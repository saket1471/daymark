"""Read a small, explicit subset of Markdown. Never modify the source."""
import datetime as dt
import hashlib
import re
from pathlib import Path

STATES = {" ": "To do", "/": "In progress", "-": "In progress",
          "!": "Blocked", "x": "Done", "X": "Done"}
LEVELS = ["Critical", "High", "Medium", "Low"]
BOX = re.compile(r"^\s*(?:[-*+]|\d+[.)])\s+\[([ /!xX-])\]\s+(.+)")
TAG = re.compile(r"(?<!\S)@(id|due|priority|status|progress)\(([^)]*)\)", re.I)
IDENT = re.compile(r"[A-Za-z0-9][A-Za-z0-9_.-]{0,63}")
HEADER = re.compile(r"^(#{1,6})\s+(.+?)\s*#*\s*$")


def digest(value):
    return hashlib.sha256(value.encode()).hexdigest()[:24]


def split_meta(text):
    lines = text.splitlines()
    meta = {}
    if lines and lines[0].strip() == "---":
        for i, line in enumerate(lines[1:60], 1):
            if line.strip() == "---":
                for item in lines[1:i]:
                    key, _, val = item.partition(":")
                    meta[key.strip().lower()] = val.strip().strip("'\"")
                return meta, lines, i + 1
    return meta, lines, 0


def parse(path, text, all_lists=False):
    """Return role, linked task IDs, parsed tasks and warnings."""
    name = Path(path).name.lower()
    project = path.split("/", 1)[0] if "/" in path else "(Root)"
    meta, lines, start = split_meta(text)
    kind = meta.get("kind", meta.get("type", "")).lower()
    links = [v.strip() for v in meta.get("task", "").split(",") if IDENT.fullmatch(v.strip())]
    if kind in ("details", "detail", "note", "reference"):
        return "Details", links, [], []
    full = (all_lists or kind in ("tasks", "task") or name in
            ("tasks.md", "todo.md", "task.md", "todos.md") or name.endswith(".tasks.md"))
    section, fence, columns = 0, "", []
    tasks, warnings = [], []
    mixed = False

    def add(title, attrs, mark=None):
        tags = {k.lower(): v.strip() for k, v in TAG.findall(title)}
        attrs.update(tags)
        title = " ".join(TAG.sub("", title).split())
        if not title:
            warnings.append(f"{path}:{n} • Missing title")
            return
        uid = attrs.get("id", "")
        if uid and not IDENT.fullmatch(uid):
            warnings.append(f"{path}:{n} • Invalid ID. Using title instead.")
            uid = ""
        key = digest(project + "\0id:" + uid if uid else path + "\0title:" + title)
        status = attrs.get("status", "").lower().replace("_", " ").replace("-", " ")
        state = {"todo": "To do", "to do": "To do", "open": "To do", "pending": "To do",
                 "in progress": "In progress", "doing": "In progress", "active": "In progress",
                 "blocked": "Blocked", "waiting": "Blocked", "done": "Done",
                 "complete": "Done", "completed": "Done"}.get(status)
        if status and not state:
            warnings.append(f"{path}:{n} • Unrecognized status '{status}'")
        state = STATES[mark] if mark and mark != " " else state or "To do"
        priority = attrs.get("priority", "Medium").title() or "Medium"
        priority = dict(zip(["P0", "P1", "P2", "P3"], LEVELS)).get(priority, priority)
        if priority not in LEVELS:
            warnings.append(f"{path}:{n} • Unknown priority. Using Medium.")
            priority = "Medium"
        due = attrs.get("due", "")
        if due:
            try:
                due = dt.date.fromisoformat(due).isoformat()
            except ValueError:
                warnings.append(f"{path}:{n} • Invalid due date '{due}'")
                due = ""
        raw = attrs.get("progress", "").rstrip("%")
        progress = None
        if raw:
            if re.fullmatch(r"\d{1,3}", raw) and int(raw) <= 100:
                progress = int(raw)
            else:
                warnings.append(f"{path}:{n} • Progress must be 0–100")
        tasks.append(dict(key=key, id=uid, project=project, title=title, status=state,
                          priority=priority, due=due, path=path, line=n,
                          progress=100 if state == "Done" else progress))

    for n, line in enumerate(lines[start:], start + 1):
        s = line.strip()
        if fence:
            if s.startswith(fence) and not s.strip(fence[0]):
                fence = ""
            continue
        block = re.match(r"^`{3,}|^~{3,}", s)
        if block:
            fence = block[0]
            continue
        heading = HEADER.match(s)
        if heading:
            depth = len(heading[1])
            if section and depth <= section:
                section = 0
            if heading[2].lower() in ("tasks", "todo", "to do", "action items") and not section:
                section = depth
                mixed = True
            columns = []
            continue
        if not full and not section:
            continue
        match = BOX.match(line)
        if match:
            add(match[2], {}, match[1])
            columns = []
        elif "|" in s:
            parts = [p.strip() for p in s.strip("|").split("|")]
            fields = [{"title": "task", "due date": "due", "task id": "id"}.get(p.lower(), p.lower()) for p in parts]
            if "task" in fields and "status" in fields:
                columns = fields
            elif columns and len(parts) == len(columns) and not all(re.fullmatch(":?-+:?", p) for p in parts):
                attrs = dict(zip(columns, parts))
                add(attrs.pop("task"), attrs)
        else:
            columns = []
    return "Tasks" if full else "Mixed" if mixed else "Details", links, tasks, warnings
