# Inspect session activity

```sh
node scripts/report-session-activity.mjs --home /path/to/prk-home
```

Pass `--history-dir` if Gateway uses a different history directory; relative paths resolve against `--home`. The report reads `main-sessions.json` and the native session JSONL files, without connecting to Gateway or writing anything. Absent `main-sessions.json` means there are no main sessions. Stop and rerun on a read error; the command prints the file and line, not a partial report.

`groups` counts managed session files and tool calls in main, project, unclassified, and child. Classification uses current persisted membership (a child promoted to user is no longer a child). Counts cover all retained branches, including archived sessions that still have a file, and exclude inherited tool calls in forked histories. Each model `toolCall` counts once even when it lacks a result; recorded SDK nested calls count separately. A kernel cell or shell call is one outer call; the report cannot recover unrecorded helper calls or operations inside arbitrary code. A missing/purged session cannot be reported; listed main IDs without a managed file appear in `unreadMainSessions`.

`main.longOperations` reports recorded tool durations strictly over 10,000 ms, including nested calls. It uses `durationMs` rather than subtracting message timestamps. `missingDurationCalls` counts calls for which JSONL has no measured duration. `incompleteNestedResults` counts results whose nested SDK record says it is incomplete. A yielded cell's initial tool duration is how long that result blocked, not its later background runtime.

`main.multiFileRounds` lists branch-local sequences of successful `edit`/`write` results with at least two distinct paths. Rounds follow native user message entries (not Gateway operation boundaries). Paths are compared lexically, without probing the target filesystem; failed edits, omitted nested arguments, and writes made outside recorded `edit`/`write` calls are not evidence of a changed file.

Each finding includes a `sessionFragment` to append to the workbench URL. Its call and result locators have the original JSONL line, native entry ID and timestamp. The fragment opens the session; for an old branch or a message not on the displayed page, use the file and line to read the original entry. Tool arguments, results, and conversation text are not included in the report.
