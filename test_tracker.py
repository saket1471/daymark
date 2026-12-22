import datetime as dt
import json
from pathlib import Path
import tempfile
import time
import unittest
from unittest.mock import patch

from markdown_tasks import parse, digest
from tracker import Tracker, bounds, ask_claude


class WorkspaceTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        base = Path(self.tmp.name)
        self.root = base / "projects"
        self.project = self.root / "Project"
        self.project.mkdir(parents=True)
        self.file = self.project / "TASKS.md"
        self.db = base / "db.sqlite"
        self.t = Tracker(self.root,self.db)

    def scan(self):
        self.assertFalse(self.t.scan(force=True))
        return self.t.state()

    def test_section_details_fences(self):
        note = "# Work\n- [ ] Unconfirmed\n## Tasks\n- [/] Do this @id(T1) @due(2027-03-02) @priority(P1)\n~~~\n- [ ] Code\n~~~\n## History\n- [ ] Other"
        (self.project/"notes.md").write_text(note)
        self.file.write_text("---\nkind: details\ntask: T1\n---\n- [ ] False positive")
        s = self.scan()
        self.assertEqual(1,len(s["tasks"]))
        self.assertEqual("High",s["tasks"][0]["priority"])
        self.assertEqual("In progress",s["tasks"][0]["status"])
        self.assertEqual(2,len(s["inbox"]))
        self.assertIn(["T1"],[f["links"] for f in s["files"]])

    def test_table(self):
        _,_,tasks,warnings = parse("todo.md","|Task|Status|Due|Priority|\n|---|---|---|---|\n|Publish|Blocked|2026-02-31|P0|")
        self.assertEqual(("Blocked","Critical",""),tuple(tasks[0][k] for k in ["status","priority","due"]))
        self.assertEqual(1,len(warnings))

    def test_baseline_id_rename_complete_remove(self):
        self.file.write_text("- [/] First @id(A) @progress(35)")
        first=self.scan()
        self.assertFalse(first["events"])
        self.assertEqual(first,self.scan())
        key=first["tasks"][0]["key"]
        self.t.action(dict(op="focus",key=key))
        self.file.write_text("- [x] Renamed @id(A)")
        s=self.scan()
        self.assertIsNone(s["focus"])
        self.assertEqual(key,s["tasks"][0]["key"])
        self.assertEqual(1,sum(e["kind"]=="Completed" for e in s["events"]))
        self.file.unlink()
        self.assertIn("Removed",[e["kind"] for e in self.scan()["events"]])

    def test_missing_root_retains_previous(self):
        self.file.write_text("- [ ] Test")
        self.scan()
        self.root.rename(self.root.with_name("elsewhere"))
        self.assertTrue(self.t.scan())
        self.assertEqual(1,len(self.t.state()["tasks"]))

    def test_switch_and_restart(self):
        self.file.write_text("- [ ] A\n- [ ] B")
        (self.root/"TODO.md").write_text("- [ ] C")
        tasks=self.scan()["tasks"]
        for t in tasks:
            self.t.action(dict(op="focus",key=t["key"]))
        self.t.action(dict(op="focus",key=tasks[-1]["key"]))
        sessions=self.t.state()["sessions"]
        self.assertEqual(3,len(sessions))
        self.assertEqual(2,sum(s["switch"] for s in sessions))
        self.assertEqual(1,sum(s["crossproject"] for s in sessions))
        self.assertIsNone(Tracker(self.root,self.db).state()["focus"])

    def test_review_and_local_edit(self):
        self.file.write_text("We should get approval.")
        idea=self.scan()["inbox"][0]
        key=idea["key"]
        self.t.action(dict(op="hide",key=key))
        self.assertFalse(self.scan()["inbox"])
        self.t.action(dict(op="reset"))
        self.t.action(dict(op="accept",key=key,title="Get approval"))
        self.t.action(dict(op="edit",key=key,status="Done"))
        self.assertEqual("Done",self.scan()["tasks"][0]["status"])
        self.assertEqual("We should get approval.",self.file.read_text())
        self.assertFalse(self.scan()["inbox"])

    def test_duplicate_and_binary(self):
        self.file.write_text("- [ ] A @id(1)\n- [ ] B @id(1)")
        (self.root/"pic.png").write_bytes(b"\xff\x00")
        s=self.scan()
        self.assertEqual(1,len(s["tasks"]))
        self.assertEqual(1,len(s["warnings"]))
        self.assertEqual("Attachment",next(f for f in s["files"] if f["path"]=="pic.png")["role"])

    def test_claude_preview_watch_and_change(self):
        path="Project/TASKS.md"
        self.file.write_text("Can someone organize the training?\nSecond line")
        self.scan()
        data=dict(path=path)
        prompt=self.t.prompt(data)[0]
        self.assertNotIn("training",self.t.prompt({})[0])
        self.t.action(dict(op="watch",key=path,check=digest(prompt)))
        self.assertEqual(path,self.t.pending_note())
        with patch("tracker.ask_claude",return_value=json.dumps([{"line":1,"title":"Arrange training"},{"line":6,"title":"Fake"}])):
            self.t.analyze(data,auto=True)
        self.assertIsNone(self.t.pending_note())
        self.assertEqual(1,len(self.scan()["inbox"]))
        self.file.write_text("Changed note")
        self.assertEqual(0,len(self.scan()["inbox"]))
        self.assertEqual(path,self.t.pending_note())
        with self.assertRaises(ValueError):
            self.t.analyze(dict(path=path,check=digest(prompt)))
        self.t.action(dict(op="unwatch",key=path))
        self.assertIsNone(self.t.pending_note())

    def test_review_summary(self):
        self.file.write_text("- [!] Risk report")
        self.scan()
        prompt=self.t.prompt({})[0]
        self.assertIn("Risk report",prompt)
        with patch("tracker.ask_claude",return_value="Resolve the blocker."):
            self.t.analyze({"check":digest(prompt)})
        self.assertEqual("Resolve the blocker.",self.scan()["insights"][0]["text"])

    def test_cli_call(self):
        with patch("tracker.shutil.which",return_value="claude.exe"),patch("tracker.subprocess.run") as run:
            run.return_value.returncode=0
            run.return_value.stdout="ok"
            self.assertEqual(ask_claude("private"),"ok")
            self.assertNotIn("private",run.call_args.args[0])
            self.assertIn("--tools",run.call_args.args[0])
            self.assertEqual(run.call_args.kwargs["input"],"private")

    def test_source_backed_progress_requires_review(self):
        self.file.write_text("Need to arrange training.")
        original=self.scan()["inbox"][0]["key"]
        self.t.action(dict(op="accept",key=original))
        self.file.write_text("Training was scheduled.")
        self.scan()
        data=dict(path="Project/TASKS.md")
        data["check"]=digest(self.t.prompt(data)[0])
        output=[dict(title="Arrange training",status="Done",line=1,target=original)]
        with patch("tracker.ask_claude",return_value=json.dumps(output)):
            self.t.analyze(data)
        state=self.scan()
        self.assertEqual("To do",state["tasks"][0]["status"])
        suggestion=state["inbox"][0]
        self.assertEqual("Done",suggestion["status"])
        self.t.action(dict(op="accept",key=suggestion["key"],status="Done"))
        state=self.scan()
        self.assertEqual(1,len(state["tasks"]))
        self.assertEqual("Done",state["tasks"][0]["status"])
        self.assertEqual([],state["inbox"])
        self.assertIn("Completed",[e["kind"] for e in state["events"]])

    def test_quick_updates_and_source_progress(self):
        source="- [/] Build @id(B-1) @progress(20)"
        self.file.write_text(source)
        task=self.scan()["tasks"][0]
        key=task["key"]
        self.t.action(dict(op="postUpdate",key=key,note="Internal reminder",progress=45))
        self.t.action(dict(op="postUpdate",key=key,note="Only note"))
        self.t=Tracker(self.root,self.db)
        state=self.scan()
        self.assertEqual(45,state["tasks"][0]["progress"])
        self.assertEqual(["Only note","Internal reminder"],[u["note"] for u in state["updates"]])
        self.assertEqual(source,self.file.read_text())
        self.assertNotIn("Internal reminder",self.t.prompt({})[0])
        self.file.write_text(source.replace("Build","Build renamed"))
        self.assertEqual(45,self.scan()["tasks"][0]["progress"])
        self.file.write_text(source.replace("20","50"))
        self.assertEqual(50,self.scan()["tasks"][0]["progress"])
        self.t.action(dict(op="postUpdate",key=key,progress=0))
        self.assertEqual(0,self.scan()["tasks"][0]["progress"])
        self.file.write_text(source.replace("[/]","[x]"))
        self.assertEqual(100,self.scan()["tasks"][0]["progress"])
        self.t.action(dict(op="postUpdate",key=key,note="Completed task note"))
        with self.assertRaises(ValueError):
            self.t.action(dict(op="postUpdate",key=key,progress=90))
        self.assertEqual(4,len(self.scan()["updates"]))

    def test_update_input_validation(self):
        self.file.write_text("- [ ] Write report")
        key=self.scan()["tasks"][0]["key"]
        for value in [None, -1,101,False,"12",50.1]:
            with self.assertRaises(ValueError):
                self.t.action(dict(op="postUpdate",key=key,progress=value,note=" "))
        with self.assertRaises(ValueError):
            self.t.action(dict(op="postUpdate",key="missing",note="Unknown task"))
        self.assertFalse(self.scan()["updates"])

    def test_inbox_progress(self):
        self.file.write_text("Need to follow up")
        key=self.scan()["inbox"][0]["key"]
        self.t.action(dict(op="accept",key=key))
        self.t.action(dict(op="postUpdate",key=key,progress=65))
        self.t.action(dict(op="edit",key=key,priority="High"))
        self.assertEqual(65,self.scan()["tasks"][0]["progress"])
        self.t.action(dict(op="edit",key=key,status="Done"))
        self.assertEqual(100,self.scan()["tasks"][0]["progress"])

    def test_time_entry_crosses_midnight(self):
        self.scan()
        midnight=int(dt.datetime(2025,1,1).timestamp())
        request=dict(op="saveTime",start=midnight-900,end=midnight+1200,note="Secret meeting")
        self.t.action(request)
        with self.assertRaises(ValueError):
            self.t.action(request)
        self.t=Tracker(self.root,self.db)
        for period,day in [("daily","2024-12-31"),("daily","2025-01-01"),("weekly","2024-12-31"),("monthly","2025-01-01")]:
            state=self.t.state(period,day)
            self.assertEqual(1,len(state["manual"]))
            self.assertNotIn("Secret meeting",self.t.prompt(dict(period=period,day=day))[0])
        ident=state["manual"][0]["id"]
        self.t.action(dict(request,id=ident,end=midnight,note="Meeting ended earlier"))
        self.assertFalse(self.t.state("daily","2025-01-01")["manual"])
        self.assertEqual("Meeting ended earlier",self.t.state("daily","2024-12-31")["manual"][0]["note"])
        self.t.action(dict(op="removeTime",id=ident))
        self.assertFalse(self.t.state("daily","2024-12-31")["manual"])

    def test_manual_validation(self):
        now=int(time.time())
        for a,b,note in [(now,now,"X"),(now,now-1,"X"),(now,now+60,"X"),(now-60,now,"  ")]:
            with self.assertRaises(ValueError):
                self.t.action(dict(op="saveTime",start=a,end=b,note=note))
        self.assertFalse(self.scan()["manual"])


    def test_range(self):
        self.assertEqual(bounds("monthly","2024-02-22"),(dt.date(2024,2,1),dt.date(2024,3,1)))
        self.assertEqual(bounds("weekly","2027-01-01")[0],dt.date(2026,12,28))

    def test_symlinks(self):
        try:
            (self.root/"loop").symlink_to(self.project,target_is_directory=True)
        except OSError:
            self.skipTest("Symlinks not available here")
        self.file.write_text("- [ ] Check")
        self.assertEqual(1,len(self.scan()["tasks"]))


if __name__ == "__main__":
    unittest.main()
