import type { HostContext } from "../host/host-state.ts";
import { entryBind } from "./bind-entry.ts";
import { entryCheckIn } from "./check-in.ts";
import { entryList } from "./list-entries.ts";
import { entryRename } from "./rename-entry.ts";
import { entrySend } from "./send-to-entry.ts";
import { registerEntryPeer } from "./register-entry-peer.ts";
import { unbindSessionEntries } from "./unbind-session-entries.ts";

export function assembleEntries(ctx: HostContext) {
  return { entryCheckIn: entryCheckIn.bind(undefined, ctx), entryList: entryList.bind(undefined, ctx),
    entryBind: entryBind.bind(undefined, ctx), entryRename: entryRename.bind(undefined, ctx),
    registerEntryPeer: registerEntryPeer.bind(undefined, ctx),
    entrySend: entrySend.bind(undefined, ctx), unbindSessionEntries: unbindSessionEntries.bind(undefined, ctx) };
}
