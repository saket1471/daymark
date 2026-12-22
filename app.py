"""Daymark local server. Python 3.10+, standard library only."""
import argparse
import datetime as dt
import json
import os
import secrets
import threading
import time
import traceback
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse, parse_qs

from tracker import Tracker, digest

BASE = Path(__file__).resolve().parent
HOME = Path(os.environ.get("LOCALAPPDATA", Path.home() / ".local" / "share")) / "Daymark"


def database(root):
    return HOME / (digest(os.path.normcase(str(Path(root).resolve()))) + ".sqlite3")


def example():
    root = HOME / "Example projects"
    today = dt.date.today()
    for name, lines in {
        "OCULUS": ["/ Benchmark the streaming adapter @progress(65) @priority(high) @id(OC-17) @due(1)",
                   "! Confirm access to the staging cluster @id(OC-18) @priority(critical) @due(-1)",
                   "  Document the retry policy @due(6)", "x Define the message contract","x Create test fixtures"],
        "Release planning": ["/ Reconcile UAT evidence @priority(high) @progress(40) @due(0)",
                             "  Send release notes @due(2)", "x Review deployment steps","x Assign rollback owners"],
        "Learning": ["/ Build a Spark streaming example @progress(30) @due(7)", "x Set up local Kafka", "  Review window functions @priority(low)"],
        "Studio": ["  Plan the next craft kit @priority(low) @due(12)", "x Order paint samples","x Photograph the new kits"]}.items():
        folder = root / name
        folder.mkdir(parents=True,exist_ok=True)
        file = folder / "TASKS.md"
        if not file.exists():
            import re
            def expand(m):
                return "@due(" + str(today+dt.timedelta(days=int(m[1]))) + ")"
            file.write_text("# " + name + "\n\n" + "\n".join("- [" + l[0] + "] " + re.sub(r"@due\((-?\d+)\)",expand,l[2:]) for l in lines) + "\n",encoding="utf-8")
    for name, body in {"OCULUS/Benchmark.md":"---\nkind: details\ntask: OC-17\n---\n# Test notes\nUse synthetic messages.\n",
                       "Release planning/Meeting.md":"# Handover\nWe should confirm the support rota on Friday.\n- [ ] Ask about sign-off coverage\n",
                       "Studio/Ideas.txt":"Need to check the size of the new boxes.\n"}.items():
        if not (root/name).exists():
            (root/name).write_text(body,encoding="utf-8")
    return root


class Handler(BaseHTTPRequestHandler):
    def log_message(self,*args):
        pass

    def send(self, value, status=200, mime="application/json"):
        body = value if isinstance(value,bytes) else json.dumps(value,ensure_ascii=False).encode()
        self.send_response(status)
        self.send_header("Content-Type",mime+"; charset=utf-8")
        self.send_header("Content-Length",str(len(body)))
        self.send_header("Cache-Control","no-store")
        self.send_header("X-Content-Type-Options","nosniff")
        self.send_header("Content-Security-Policy","default-src 'self'; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'")
        self.end_headers()
        self.wfile.write(body)

    def allowed(self):
        host = "127.0.0.1:" + str(self.server.server_port)
        return self.headers.get("Host") == host and self.headers.get("Origin","http://"+host) == "http://"+host

    def do_GET(self):
        if not self.allowed():
            return self.send({},403)
        url = urlparse(self.path)
        if url.path in ("/","/ui.js","/style.css"):
            file = {"/":"index.html","/ui.js":"ui.js","/style.css":"style.css"}[url.path]
            raw = (BASE / "web" / file).read_bytes().replace(b"__TOKEN__",self.server.secret.encode())
            return self.send(raw,200,{"index.html":"text/html","ui.js":"text/javascript","style.css":"text/css"}[file])
        if url.path == "/state":
            args = parse_qs(url.query)
            try:
                state = self.server.tracker.state(args.get("period",["daily"])[0], args.get("day",[""])[0])
                return self.send(dict(state, interval=self.server.interval, auto=self.server.auto, aiError=self.server.ai_error or self.server.note_error))
            except (ValueError,OverflowError,OSError):
                return self.send({"error":"Invalid date"},400)
        return self.send({},404)

    def do_POST(self):
        if self.path != "/action" or not self.allowed() or self.headers.get("X-Daymark") != self.server.secret:
            return self.send({},403)
        try:
            size = int(self.headers.get("Content-Length","0"))
            if not 1 <= size <= 65536:
                raise ValueError("Invalid request size")
            data = json.loads(self.rfile.read(size))
            tracker = self.server.tracker
            op = data["op"]
            message = ""
            if op == "scan":
                message = tracker.scan(True) or "Scan complete"
            elif op == "preview":
                prompt = tracker.prompt(data)[0]
                return self.send(dict(prompt=prompt,check=digest(prompt)))
            elif op == "analyze":
                message = tracker.analyze(data)
            elif op == "quit":
                threading.Thread(target=self.server.shutdown, daemon=True).start()
                message = "Tracker stopped"
            else:
                tracker.action(data)
            return self.send(dict(message=message))
        except (OSError,ValueError,KeyError,TypeError,AttributeError) as err:
            return self.send(dict(error=str(err)),400)


def watch(server):
    tracker = server.tracker
    last_try = last_note = 0
    while not server.finished.wait(server.interval):
        try:
            if tracker.scan():
                continue
            path = tracker.pending_note()
            if path and time.time()-last_note >= 300 and not tracker.ai_lock.locked():
                last_note = time.time()
                def extract(note):
                    try:
                        tracker.analyze({"path":note},auto=True)
                        server.note_error = ""
                    except Exception as err:
                        server.note_error = str(err)
                threading.Thread(target=extract,args=(path,),daemon=True).start()
                continue
            if not server.auto:
                continue
            prompt = tracker.prompt({"period":"weekly"})[0]
            signature = digest(prompt)
            with tracker.connect() as c:
                changed = tracker.get(c,"last_auto","") != signature
            if changed and time.time()-last_try >= 1800 and not tracker.ai_lock.locked():
                last_try = time.time()
                def review(sig):
                    try:
                        tracker.analyze({"period":"weekly"},auto=True)
                        with tracker.connect() as c:
                            tracker.put(c,"last_auto",sig)
                        server.ai_error = ""
                    except Exception as err:
                        server.ai_error = str(err)
                threading.Thread(target=review,args=(signature,),daemon=True).start()
        except Exception:
            tracker.error = "Background scan failed. Check the log. Retrying."
            traceback.print_exc()


def serve(args):
    root = example() if args.demo else Path(args.root).expanduser().resolve()
    if not root.is_dir():
        raise ValueError("Project directory unavailable.")
    server = ThreadingHTTPServer(("127.0.0.1",args.port),Handler)
    tracker = Tracker(root, database(root),args.all_checklists)
    server.tracker = tracker
    server.secret = secrets.token_hex(24)
    server.interval, server.auto = max(3,args.interval),args.auto_insights
    server.finished = threading.Event()
    server.ai_error = server.note_error = ""
    tracker.scan(True)
    threading.Thread(target=watch,args=(server,),daemon=True).start()
    url = f"http://127.0.0.1:{server.server_port}/"
    print("Daymark",url,"watching",root,flush=True)
    if args.open:
        webbrowser.open(url)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.finished.set()
        server.server_close()
        tracker.action({"op":"stop"})


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description="Read-only local project tracker")
    arg = cli.add_mutually_exclusive_group(required=True)
    arg.add_argument("--root",help="Directory containing your project folders")
    arg.add_argument("--demo",action="store_true")
    cli.add_argument("--open",action="store_true",help="Open the dashboard")
    cli.add_argument("--port",type=int,default=8765)
    cli.add_argument("--interval",type=int,default=15)
    cli.add_argument("--all-checklists",action="store_true",help="Treat checkboxes in all notes as confirmed")
    cli.add_argument("--auto-insights",action="store_true",help="Send task data to Claude on change (30 min cooldown)")
    serve(cli.parse_args())
