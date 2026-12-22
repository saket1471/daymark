"""Windows control panel. All persistent changes require user action."""
import json
import os
import subprocess
import sys
import time
import webbrowser
import winreg
from pathlib import Path
from tkinter import Tk, StringVar, BooleanVar, filedialog, messagebox, ttk
from urllib.request import urlopen,Request
import re
from app import BASE, HOME, database, example

URL = "http://127.0.0.1:8765/"
REG = r"Software\Microsoft\Windows\CurrentVersion\Run"
HOME.mkdir(parents=True,exist_ok=True)
config = HOME / "settings.json"
log = HOME / "server.log"
pythonw = Path(sys.executable).with_name("pythonw.exe")
if not pythonw.exists():
    pythonw = Path(sys.executable)


def running():
    try:
        with urlopen(URL+"state",timeout=2) as response:
            data = json.load(response)
            if "tasks" in data and "inbox" in data:
                return data
    except Exception:
        pass


def stop():
    if running():
        with urlopen(URL,timeout=3) as response:
            token = re.search(r'name="token" content="([0-9a-f]+)"', response.read().decode())[1]
        with urlopen(Request(URL+"action",b'{"op":"quit"}',{"X-Daymark":token}),timeout=5) as response:
            response.read()
        for _ in range(40):
            time.sleep(.15)
            if not running():
                break
    status.set("Stopped")


def launch(settings,show=True):
    root = Path(settings["folder"])
    if not settings["folder"] or not root.is_dir() or database(root).is_relative_to(root.resolve()):
        raise ValueError("Choose your projects folder, outside the Daymark data folder. Avoid selecting an entire drive or user profile.")
    current = running()
    if current and (Path(current["root"])!=root.resolve() or current["auto"]!=settings["auto"]):
        stop()
        current = None
    if not current:
        args = [str(pythonw), str(BASE/"app.py"),"--root",str(root.resolve())]
        if settings["auto"]:
            args.append("--auto-insights")
        with log.open("ab") as out:
            child = subprocess.Popen(args,cwd=BASE,stdout=out,stderr=out,stdin=subprocess.DEVNULL,
                                     creationflags=subprocess.CREATE_NO_WINDOW)
        for _ in range(80):
            time.sleep(.2)
            if running():
                break
            if child.poll() is not None:
                raise ValueError("Failed to start. Check " + str(log) + " and port 8765.")
    if show:
        config.write_text(json.dumps(settings),encoding="utf8")
        status.set("Running on 127.0.0.1:8765" if running() else "Starting up. Refresh in a moment.")
        webbrowser.open(URL)


saved = json.loads(config.read_text(encoding="utf8")) if config.exists() else {}
if "--login" in sys.argv:
    if saved and not running():
        for _ in range(12):
            if Path(saved["folder"]).is_dir():
                launch(saved,False)
                break
            time.sleep(5)
    sys.exit()

window = Tk()
window.title("Daymark  /  Windows setup")
window.resizable(True,False)
panel = ttk.Frame(window,padding=24)
panel.pack(fill="both",expand=True)
panel.columnconfigure(0,weight=1)
folder = StringVar(value=saved.get("folder",""))
auto = BooleanVar(value=saved.get("auto",False))
status = StringVar(value="Running" if running() else "Stopped")
with winreg.CreateKeyEx(winreg.HKEY_CURRENT_USER,REG,0,winreg.KEY_READ | winreg.KEY_SET_VALUE) as key:
    try:
        winreg.QueryValueEx(key,"DaymarkTracker")
        enabled = True
    except FileNotFoundError:
        enabled = False
startup = BooleanVar(value=enabled)


def begin():
    try:
        if auto.get() and not messagebox.askokcancel("Allow background Claude reviews?",
           "When the review data changes, send task titles, project names, dates, status, progress, recent task changes (including relative paths if moved) and switch count to the Claude Code provider. Usage may be billed. Only use approved content."):
            return
        command = subprocess.list2cmdline([str(pythonw),str(BASE/"windows.py"),"--login"])
        if startup.get() and len(command)>259:
            raise ValueError("Move the app to a shorter path for Windows startup.")
        launch(dict(folder=folder.get(),auto=auto.get()))
        with winreg.CreateKeyEx(winreg.HKEY_CURRENT_USER,REG,0,winreg.KEY_READ | winreg.KEY_SET_VALUE) as key:
            if startup.get():
                winreg.SetValueEx(key,"DaymarkTracker",0,winreg.REG_SZ,command)
            else:
                try:
                    winreg.DeleteValue(key,"DaymarkTracker")
                except FileNotFoundError:
                    pass
    except Exception as err:
        messagebox.showerror("Daymark",str(err))


def choose():
    selected = filedialog.askdirectory(title="Choose the parent folder containing your projects")
    if selected:
        folder.set(selected)


def demo():
    folder.set(str(example()))
    auto.set(False)
    startup.set(False)


ttk.Label(panel,text="Daymark",font=("Segoe UI",20,"bold")).grid(row=0,column=0,sticky="w")
ttk.Label(panel,textvariable=status).grid(row=0,column=1,sticky="e")
ttk.Label(panel,text="Choose the folder containing your projects. Source files stay read-only.").grid(row=1,columnspan=2,sticky="w",pady=12)
ttk.Entry(panel,textvariable=folder,width=60).grid(row=2,column=0,sticky="ew",padx=(0,8))
ttk.Button(panel,text="Browse…",command=choose).grid(row=2,column=1)
ttk.Checkbutton(panel,text="Start in the background when I sign in to Windows",variable=startup).grid(row=3,columnspan=2,sticky="w",pady=(16,4))
ttk.Checkbutton(panel,text="Send changed task summaries to Claude automatically (30 min cooldown)",variable=auto).grid(row=4,columnspan=2,sticky="w")
ttk.Separator(panel).grid(row=5,columnspan=2,sticky="ew",pady=16)
buttons=ttk.Frame(panel)
buttons.grid(row=6,columnspan=2,sticky="ew")
for title, fn in [("Use sample folder",demo),("Stop tracker",stop),("Save & open dashboard",begin)]:
    ttk.Button(buttons,text=title,command=fn).pack(side="left",padx=(0,10))
ttk.Label(panel,text="Closing this window leaves the tracker running. To disable sign-in startup,\nclear the checkbox and save before stopping.").grid(row=7,columnspan=2,sticky="w",pady=(14,0))
window.mainloop()
