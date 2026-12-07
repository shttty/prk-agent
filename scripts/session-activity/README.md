# Inspect session activity

```sh
node scripts/report-session-activity.mjs --home /path/to/prk-home
```

Pass `--history-dir` if Gateway uses a different history directory; relative paths resolve against `--home`. The report reads `main-sessions.json` and the native session JSONL files, without connecting to Gateway or writing anything. Absent `main-sessions.json` means there are no main sessions. Stop and rerun on a read error; the command prints the file and line, not a partial report.

`groups` counts managed session files and tool calls in main, project, unclassified, and child. Classification uses current persisted membership (a child promoted to user is no longer a child). Counts cover all retained branches, including archived sessions that still have a file, and exclude inherited tool calls in forked histories. Each model `toolCall` counts once even when it lacks a result; recorded SDK nested calls count separately. A kernel cell or shell call is one outer call; the report cannot recover unrecorded helper calls or operations inside arbitrary code. A missing/purged session cannot be reported; listed main IDs without a managed file appear in `unreadMainSessions`.

`main.longOperations` reports recorded tool durations strictly over 10,000 ms, including nested calls. It uses `durationMs` rather than subtracting message timestamps. `missingDurationCalls` counts calls for which JSONL has no measured duration. `incompleteNestedResults` counts results whose nested SDK record says it is incomplete. A yielded cell's initial tool duration is how long that result blocked, not its later background runtime.

`main.multiFileRounds` lists branch-local sequences of successful `edit`/`write` results with at least two distinct paths. Rounds follow native user message entries (not Gateway operation boundaries). Paths are compared lexically, without probing the target filesystem; failed edits, omitted nested arguments, and writes made outside recorded `edit`/`write` calls are not evidence of a changed file.

Each finding includes a `sessionFragment` to append to the workbench URL. Its call and result locators have the original JSONL line, native entry ID and timestamp. The fragment opens the session; for an old branch or a message not on the displayed page, use the file and line to read the original entry. Tool arguments, results, and conversation text are not included in the report.

## Compare time windows

Add `--since 7d`, `--since 24h`, or `--since 30m` to count calls issued since that long ago, or give an absolute timestamp such as `--since 2026-12-01T00:00:00Z`. Date-only values mean midnight UTC; times need a `Z` or an offset. The lower bound is inclusive and appears as UTC in `window.since`. A call's native assistant entry sets its time; its result and nested calls follow it, even if recorded later. Session inventory, current membership and unread main IDs don't change with the window. Omit `--since` for all retained history.

## Tool Ergonomics & Cognitive Load

`ergonomics.byModel` groups activity from all managed sessions by the issuing assistant's stored model (or `unknown`). `ergonomics.totals` recomputes rates and averages from combined counts, so a lightly sampled model doesn't carry the same weight as a busy one.

- `errorRetries`: A streak starts at the second adjacent failure in a branch and user round. Each adjacent pair shares a tool name or known normalized path, and comes from the same model. The breakdown counts failed attempts in streaks by `hashline`, `validation` or `other`. Recorded nested outcomes take precedence over duplicate enclosing errors. An observed success breaks the streak.
- `workarounds`: Counts recognizable Python source patterns: custom file helper definitions, `Path(...).read_text` / `write_text`, `open(...)`, and file-command or heredoc invocations of `bash`. `properCalls` counts direct calls to `read`, `write`, `edit`, `grep`, `glob`, and `ls`, including the `__prk__` aliases. `bypassRatio` is `bypassEvents / (properCalls + bypassEvents)`, or `null` with no samples. A helper definition and an operation in its body are distinct signals.
- `redundancy`: Counts `print(...)` wrapping `bash`, `read`, `grep`, `edit`, or `write`, plus emitted PRK notices about overwritten or deleted preinstalled names. A notice listing several names counts once.
- `discovery`: Counts emitted `No callable Gateway tool` errors, `gateway.search(...)` expressions, and runs of at least two adjacent search expressions in a branch and user round. Other recognized operations, a non-search cell without recognizable operations, an intervening outer tool, or a model change break a search streak.
- `cognitiveTax`: `thinkingBeforeToolCall` counts visible Unicode characters from preceding thinking blocks in the **same** assistant message, separately for each outer tool call (no visible thinking contributes zero). `kernelRoundTripsPerEditedFile` counts unique recorded cells touching a file that had a successful nested `edit` or `write` in the same model, branch and user round. Multiple operations in a cell count once for that file. Successful nested edits/writes establish the edited-file sample; file callbacks and explicit filesystem-tool traces also capture reads and failed attempts. The average is `roundTrips / fileSamples`, or `null` with no samples.

Code-pattern counts describe submitted source, not execution: loops, dynamic calls, and commands built at runtime needn't match them. Result-based counts only see recorded output and operation metadata, not work completed after a yielded receipt or missing from bounded records. The ergonomics section publishes counts only, not paths, queries, code, errors, or thinking text.
