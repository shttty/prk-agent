import type { HostContext } from "../host/host-state.ts";
import { WireError } from "../wire/create-error.ts";
import { isUserSession } from "../derivation/is-user-session.ts";
import { requireEntry } from "./require-entry.ts";

export function entrySend(ctx: HostContext, sessionId: string, entryId: string, text: string): { accepted: true } {
  const source = ctx.methods.storedSession(sessionId);
  if (!isUserSession(ctx, source)) throw new WireError("INVALID_REQUEST", "Only user sessions can send to entries.");
  requireEntry(ctx, entryId);
  if (!ctx.entries.online.get(entryId)?.({ entryId, sessionId, label: source.label, text })) {
    throw new WireError("UNAVAILABLE", `Entry ${entryId} is offline; nothing was sent.`);
  }
  return { accepted: true };
}
