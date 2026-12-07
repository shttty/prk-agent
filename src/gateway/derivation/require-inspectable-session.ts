import type { HostContext } from "../host/host-state.ts";
import { WireError } from "../wire/create-error.ts";

export function requireInspectableSession(ctx: HostContext, actor: string, target: string) {
  const selected = ctx.methods.storedSession(target);
  if (selected.sessionId !== actor && !ctx.methods.canControlSession(actor, selected.sessionId)) {
    throw new WireError("FORBIDDEN", "Session inspection requires control authority: self, main, or an owner-chain ancestor.");
  }
  const loaded = selected.sleeping ? undefined : ctx.host.collection.get(selected.sessionId);
  const runtime = loaded?.session.sessionId === selected.sessionId ? loaded : undefined;
  return { selected, runtime, manager: runtime?.session.sessionManager ?? selected.manager };
}
