# Daymark for Windows

A background tracker for one folder of personal projects. Daymark reads your project files and stores its own data separately. Start with the sample projects if you want to try the controls first.

## Upgrading an existing installation

Open the old control panel and choose **Stop tracker**. Close the control panel. Extract this version into the same installation directory, replacing the application files. Start it again, choose the same projects folder and refresh any open dashboard tabs. The scanner adds two tables to the same SQLite database on startup. Your personal projects and existing history stay in place. If you move the app, save your sign-in setting again.

## Quick updates and meetings

**Add a task update.** Select **Update** under any task title or **Quick update** in its details. Type a note, choose a progress percentage, or do both. Select **Save update** or press Ctrl+Enter. Choose Update again for the full timestamped history, newest first.

- Applies to confirmed Markdown tasks and tasks accepted from the inbox. Use a stable task ID in Markdown to preserve the connection through renames.
- Each update is stored locally. Source files stay unchanged. Progress in Daymark takes precedence until the source percentage changes, the task is completed, or the task disappears from the scan. A note alone keeps existing progress. Progress of 100% leaves the status unchanged. A completed task accepts notes only.
- Task updates appear in Reports based on the time you saved them. A historical update keeps the original title.

**Log an unplanned meeting.** Open **Log time** at the top of the dashboard. The default is the last 30 minutes.

1. Choose the last 15, 30, 45 or 60 minutes or set both local date and time fields. Use different dates for an overnight entry.
2. Enter a brief note such as “Meeting with release team on UAT coverage”.
3. Select **Save time** or press Ctrl+Enter.

No project, task or timer is required. Use **Focus log** or **Reports** to find the entry by its actual date, edit it or delete it. You can backfill entries from before the first scan. The end must be in the past, after the start. Exact duplicates are rejected. Manual time never starts or stops a focus timer and never counts as a context switch.

The daily, weekly and monthly reports and Markdown exports include both kinds of notes. Durations are clipped to the selected period. A meeting from 10:30 to 11:30 and a focus session from 10:00 to 11:00 give 60 minutes each and 90 minutes combined. Only overlapping minutes are deducted. Do not add the category totals yourself.

Daymark excludes the text of these task updates and meeting notes from its Claude prompts. A saved task percentage and the last update timestamp may appear in enabled task summaries. Exported reports contain the notes, so choose the export destination carefully.

## Start in Windows

1. Install Python 3.10 or later from [python.org](https://www.python.org/downloads/windows/) with the launcher and Tcl/Tk. The app uses the standard library. No pip install or database service is required.
2. Extract the entire archive. Keep Daymark in a permanent folder such as `C:\Tools\Daymark` outside your projects. Leave the `web` folder next to the Python files.
3. Double-click `Start.cmd`. Choose **Use sample folder** or **Browse** to the parent of your project folders. Choose a specific folder, not a whole drive or Windows user profile.
4. For a persistent watcher, select **Start in the background when I sign in to Windows**. Leave automatic Claude summaries off while testing.
5. Select **Save & open dashboard**. Bookmark [Daymark](http://127.0.0.1:8765/). Close the setup window. The browser and setup window can both be closed while the scanner runs.
6. Run `Start.cmd` again to change folders, open the dashboard, or stop the tracker. To remove sign-in startup, uncheck it and save before stopping. Moving the extracted app requires saving the startup setting again. Selecting sample mode and saving also turns off automatic startup.

The first scan is a baseline. Reports begin with subsequent observed changes. The tracker runs during your Windows session. It cannot scan during sleep, while powered off or before sign-in. After downtime it compares the current state with the last snapshot.

## Start with existing mixed notes

Use one folder per project. Subfolders stay with that project. Files immediately under the watched folder appear in **(Root)**. Daymark does not require renaming your old notes.

| Purpose | Example path | Detection |
|---|---|---|
| Confirmed tasks | `OCULUS\TASKS.md` | Checkboxes and simple task tables |
| Mixed notes | `OCULUS\meetings\standup.md` | Confirmed checkboxes under a Tasks heading, other likely actions in Review inbox |
| Supporting context | `OCULUS\details\adapter.md` | Explicit `kind: details` prevents automatic suggestions |
| Attachment | `OCULUS\diagrams\flow.drawio` | Name, size and modification time only |

### Confirmed tasks

Use `TASKS.md`, `TASK.md`, `TODO.md`, `TODOS.md` or any `*.tasks.md`. You can also use `kind: tasks` in the front matter. Names are case-insensitive. Inside any other note use a heading called Tasks, To do, Todo or Action items. That section ends at the next heading of the same or higher level.

```markdown
## Tasks

- [ ] Agree on retention period @id(OC-01) @priority(medium)
- [/] Benchmark the adapter @id(OC-02) @priority(high) @progress(65) @due(2027-01-15)
- [!] Obtain access to the test cluster @id(OC-03) @priority(critical)
- [x] Publish test fixtures @id(OC-04)

## Discussion

We should check peak traffic with the source team.
```

| Marker | Meaning |
|---|---|
| `[ ]` | To do |
| `[/]` or `[-]` | In progress |
| `[!]` | Blocked |
| `[x]` or `[X]` | Done |

Tags are optional. Use `@status(in progress)` with an empty checkbox if your editor only supports standard Markdown checkboxes. Non-empty markers take precedence. Priorities are Critical, High, Medium (default) and Low, or P0 through P3. Due dates use ISO YYYY-MM-DD. Progress is an explicit whole number from 0 to 100. Checking a task off sets progress to 100. A percentage alone does not close a task.

Use an ID unique inside each project to keep history across renames and moves within that project. Allowed characters are ASCII letters, digits, dots, underscores and hyphens, beginning with a letter or digit, up to 64 characters. Without an ID, identity is based on the relative path and title. Changing either will look like a removal and addition. Duplicate keys produce a warning and only the first is included.

Simple Markdown tables also work. Task and Status are required. Use one row per task without embedded pipes.

```markdown
| ID | Task | Status | Priority | Due | Progress |
|---|---|---|---|---|---|
| OC-05 | Run replay test | In progress | High | 2027-01-19 | 30 |
```

### Details and linked notes

Use a short front matter block at the beginning of a supporting document. This parser recognizes simple single-line fields rather than full YAML. Add one ID or a comma-separated list from the same project. Click a task title to find linked notes and the source line.

```markdown
---
kind: details
task: OC-02, OC-03
---
# Test assumptions
- [ ] Example checklist used in documentation
```

This file is excluded from automatic task parsing and local suggestions. You can still explicitly select the file for Claude. A file with ordinary free text needs no header. Heuristics recognize English cues such as “Need to”, “We should”, “Follow up”, “TODO” and unchecked boxes. Review them before accepting. Fenced code is ignored by the local parser. For prose without obvious cues, use **Files → Extract**.

**Two ways to update a task**

- Edit confirmed Markdown tasks in your editor and wait for the next scan or click **Scan now**. Daymark never writes back.
- Review inbox suggestions, adjust title, priority, status and date, then choose **Add task**. These tasks live in SQLite. Click the title to edit or archive them. Editing the original note does not silently change accepted tasks. A later extraction can propose a status update from the same source note. Verify the quoted evidence before applying it. If you move a local task into Markdown, archive the local copy to avoid counting it twice. Dismissed suggestions can be restored as a group in the inbox. Archiving removes the editable local record. Historical events remain.

## Daily workflow

- **Overview** shows current status, due date, priority and last update. Click a metric to filter or a column to sort. Initial update time comes from the file modification time. Later updates reflect observed changes to the task's fields. The project ratio is completed tasks divided by total tasks.
- **Parallel tasks** groups current in-progress tasks by project and lists blockers. Use this to review how much is open at once.
- **Focus log** records one active timer. Play on task A, then play on task B while A is active. That is one switch. Moving to a different project also records a project switch. Stop between sessions to record a break. The timer measures elapsed time, including idle time and sleep. A normal shutdown stops it. On restart after a crash the last heartbeat limits the elapsed time. There is no keyboard or app surveillance.
- The separate estimate counts a transition when two consecutive batches of edits affect different single projects within 30 minutes. A multi-project batch resets the comparison. Background sync can produce false positives. The estimate is never added to timed switches.
- **Reports** offers daily, Monday-to-Sunday weekly and calendar monthly views using local dates. Pick a date and export Markdown anywhere outside the watched folder. Durations are clipped to the selected period. Counts are events. Repeated completion can count twice. A task already done when first discovered is not a newly observed completion. Files disappearing are removals, never assumed completions.
- **Insights** includes a local summary plus your most recent 20 Claude reviews. For another period, go to Reports and select **Claude review**. The prompt distinguishes the current snapshot from the selected period's changes.

## Optional Claude Code setup

Install the native Windows [Claude Code CLI](https://code.claude.com/docs/en/setup), run `claude` in a terminal to sign in and check `claude --version`. Restart Daymark after installing. The executable must be on PATH for the Windows user who starts Daymark. A desktop chat app alone is insufficient.

**Local CLI does not mean offline inference.** Claude Code can send input to an external model provider. Costs and retention depend on your setup. See [CLI flags](https://code.claude.com/docs/en/cli-reference) and [data usage](https://code.claude.com/docs/en/data-usage). Use only material permitted by your organization. For restricted work, keep Claude off or use a separately approved configuration. The app does not verify which provider is selected. Safe mode may disable custom integrations. Test with synthetic notes first.

| Control | Data and frequency |
|---|---|
| Files → Extract → Send to Claude | Shows the exact application prompt before sending. Includes the first 16,000 characters of one note and titles, keys and statuses of tasks accepted from it. Up to 20 items per response. |
| Files → Extract → Watch this note with Claude | Explicit opt-in per path, including future content at that path. Processes the first version and changed text automatically, at most one note per five minutes per running app. Disable in Files → Stop watching. |
| Insights or Reports → Preview | Up to 120 current tasks, 60 task changes and the period's switch count. Includes project names, titles, dates and progress. Change descriptions can include relative paths. No attachment bodies. |
| Windows setup → Automatic summaries | Opt-in weekly review when the summary input changes, with a 30-minute cooldown while running. A date change can trigger a new review. Independent of individual note watches. |

To disable all model requests, clear automatic summaries in setup and stop every watched note in Files. An already running call may finish. The CLI receives prompts via stdin from a temporary working directory, with safe mode, built-in tools and MCP tools disabled, and session persistence off. The app rejects stale manual previews and displays text output. These measures do not guarantee provider privacy or accurate model judgments. Generated tasks and proposed changes require review. The integration uses an evidence line number and shows the original line. One candidate per distinct source line is retained. Split compound actions across lines when possible.

## Storage, limits and maintenance

- Python polls every 15 seconds, reusing parsed content when size and modification timestamp match. Manual scan rereads supported text. Changes made and reverted between scans can be missed. The open dashboard checks for updates every five seconds when idle.
- UTF-8 `.md`, `.markdown` and `.txt` files up to 2 MiB are parsed. Larger or undecodable files raise a warning. Attachments, including PDFs and Office files, are metadata only. Hidden dot names, symlinks, Windows reparse points (including some cloud files), temporary Office files and common build folders are skipped. Use a normal local copy if your sync service marks files as reparse points.
- SQLite data, settings and launcher logs live under `%LOCALAPPDATA%\Daymark`. One database per root path. Moving a root starts fresh history. Local data is unencrypted and includes filenames, accepted tasks, candidate excerpts, historical activity and saved reviews. Removing a source file does not erase history. Stop the tracker before backing up or removing its data directory.
- The app binds only to `127.0.0.1`. This is a personal dashboard without login. Other programs and users on the same Windows machine may be able to access it. Do not expose it through port forwarding or a shared host. The setup option writes only a per-user `DaymarkTracker` value in the Windows Run key.
- A scan error keeps the previous snapshot. Check the warning and folder permissions. For a connection error, check `%LOCALAPPDATA%\Daymark\server.log` and port 8765. For CLI failures, check sign-in, supported flags, network and usage limits. Manual requests time out after 120 seconds.
- This version is designed for a personal folder. Every scan enumerates all included files and the dashboard receives a complete inventory. Choose a focused root and avoid large generated or dependency directories.

## Command line and tests

From the extracted Daymark directory, run one server per project root. Stop the launcher instance before starting a foreground instance.

```powershell
py -3 app.py --demo --open
py -3 app.py --root "D:\Personal\Projects" --open --interval 15
py -3 -m unittest -v
```

The first two commands are alternatives. Use Ctrl+C to stop a foreground server. Optional flags include `--port 8770`, `--all-checklists` to confirm ordinary checklists everywhere except explicit details files, and `--auto-insights` to enable automatic summary requests. The Windows control panel manages only port 8765.

## Technology choices

| Component | Choice | Why |
|---|---|---|
| Scanner | Python pathlib, os.walk and a polling thread | Handles nested folders and atomic file saves without a background service installation |
| State | SQLite snapshots, event rows and sessions | Durable history and transactions with no separate database server |
| Windows controls | Tkinter, pythonw and optional user sign-in startup | Folder picker and background operation without admin setup |
| Dashboard | Local HTTP server, HTML, CSS and JavaScript | No Node build, external scripts, fonts or hosted site |
| Analysis | Claude Code subprocess | Reuses an existing CLI login and keeps inference optional |

For a much larger collection, the first improvements would be filesystem notifications plus periodic reconciliation, indexed task rows, and pagination. For multiple users, add authentication and an appropriate application server before sharing anything.
