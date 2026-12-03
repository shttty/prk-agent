import type { EntryCheckIn } from "../../../../shared/entry-bindings/entry-types.ts";
import { writeFrame } from "../../socket-channel/write-frame.ts";
import type { Request } from "../../wire/wire-types.ts";
import type { PeerContext, Respond } from "../connection/peer-state.ts";

export function dispatchEntries(ctx: PeerContext, respond: Respond, { id, method, params }: Request): void {
  const { host, limits } = ctx.listener;
  const { socket } = ctx;
  if (method === "entry_list") { respond(id, host.entryList()); return; }
  const entryId = params.entryId as string;
  if (method === "entry_check_in") {
    const record = host.entryCheckIn(params as unknown as EntryCheckIn);
    if (respond(id, record)) {
      ctx.releaseEntry?.();
      ctx.releaseEntry = host.registerEntryPeer(entryId, (details) => writeFrame(socket,
        { v: 1, entry: { type: "entry_send", details } }, limits.outputBytes, limits.outputBytes));
    }
  } else if (method === "entry_bind") respond(id, host.entryBind(entryId, params.sessionId as string | null));
  else if (method === "entry_rename") respond(id, host.entryRename(entryId, params.label as string));
}
