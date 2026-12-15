# External entries

An entry is one external client instance, such as one QQ bot. It reports a stable ID from its own configuration: `<kind>:<instance>` (for example `qq:<appid>`). The Gateway keeps the entry label and the current binding in `<PRK home>/entry-bindings.json`. Binding is one destination per entry, many entries per session; it is routing, not authority.

## Unix socket

| Method | Parameters | Result |
| --- | --- | --- |
| `entry_check_in` | `{entryId,kind,label?}` | `EntryRecord` |
| `entry_list` | `{}` | `{entries:EntryRecord[]}` |
| `entry_bind` | `{entryId,sessionId:string|null}` | `EntryRecord` |
| `entry_rename` | `{entryId,label}` | `EntryRecord` |

`EntryRecord` is `{entryId:string,kind:string,label:string,sessionId:string|null,lastSeenAt:string}`. `lastSeenAt` is the ISO timestamp of the last successful check-in. `kind` is a lowercase ASCII identifier (1–32 chars); the ASCII instance portion is 1–95 chars and the full ID is at most 128. Entry labels use the standard `limits.labelChars` (200 by default). A default label is used only at first registration. The same socket can observe collection changes and subscribe to its bound session without creating a second copy of the route.

The `subscribeSessions` snapshot includes all `entries`. The collection stream publishes `{v:1,collection:{type:"entry_changed",timestamp,details:EntryRecord}}`. Details is the whole changed record; a `null` session ID means unbound. An entry rereads its binding and resubscribes after reconnect. Binding rejects a missing or archived session. Archive or destruction clears all bindings to the affected session. An IM adapter with an unbound entry creates a local `main` session and binds it on the next message, not on check-in. Explicit `/new` does the same; `/resume` binds to a selected session. Web mutations and observation are described in [HTTP](http.md#independent-web-workbench).

## Outbound

A top-level user session can call `entry_send({entry,text})`. `entry` is the entry ID, `text` is non-empty and at most 4000 characters. The Gateway sends `{v:1,entry:{type:"entry_send",details:{entryId,sessionId,label,text}}}` only to the entry's latest live check-in connection. The label is the source session label, or `""` for an unnamed session. The adapter identifies the source in the IM message. This does not change the binding. An unknown or offline entry is an explicit error; no queue or replay. Acceptance confirms the live wire handoff to the adapter, not IM delivery.

## Incoming attachments

Upload to the bound session's target library first, using the same [workspace streaming](workspace.md) as Web. Then send the text with one `[prk-attachment path=…]` reference line per upload via `send`. Keep paths and binary bytes on the existing upload path; `send` has no inline attachment field. The Gateway and adapter log send failures where they occur.
