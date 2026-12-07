import type { HostContext } from "../host/host-state.ts";
import type { SessionRuntime } from "../../sessions/runtime/runtime-types.ts";
import { readSessionDerivation } from "../session-views/readability/read-session-derivation.ts";
import { readPendingChild } from "./read-pending-child.ts";

export async function sweepPendingChildren(ctx: HostContext, parentSessionId: string, runtime: SessionRuntime): Promise<void> {
  const pending = [];
  for (const entry of ctx.host.history.listAll()) {
    if (entry.archived) continue;
    try {
      const derived = readSessionDerivation(ctx, entry);
      if (derived?.owner !== parentSessionId) continue;
      const manager = ctx.host.collection.get(entry.sessionId)?.session.sessionManager ?? entry.manager;
      const child = readPendingChild(ctx.methods.managedSessionSnapshot(entry), derived, manager);
      if (child) pending.push(child);
    } catch (cause) {
      console.error(`[${new Date().toISOString()}] Recovery could not inspect child candidate ${entry.sessionId} for ${parentSessionId}.`, cause);
    }
  }
  if (pending.length === 0) return;
  await runtime.session.sendCustomMessage({
    customType: "gateway-internal-notification", display: false,
    content: `[恢复后待处理的直属子会话]\n${JSON.stringify(pending)}`,
  }, { triggerTurn: false });
}
