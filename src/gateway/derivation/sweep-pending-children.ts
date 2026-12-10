import { randomUUID } from "node:crypto";
import type { HostContext } from "../host/host-state.ts";
import { readSessionDerivation } from "../session-views/readability/read-session-derivation.ts";
import { readPendingChild } from "./read-pending-child.ts";

export function sweepPendingChildren(ctx: HostContext, parentSessionId: string): void {
  const pending = [];
  for (const entry of ctx.host.history.listAll()) {
    if (entry.archived) continue;
    try {
      const derived = readSessionDerivation(ctx, entry);
      if (derived?.owner !== parentSessionId) continue;
      const manager = ctx.host.collection.get(entry.sessionId)?.session.sessionManager ?? entry.manager;
      const child = readPendingChild(ctx.methods.managedSessionSnapshot(entry, undefined, "routing"), derived, manager);
      if (child) pending.push(child);
    } catch (cause) {
      console.error(`[${new Date().toISOString()}] Recovery could not inspect child candidate ${entry.sessionId} for ${parentSessionId}.`, cause);
    }
  }
  if (pending.length === 0) return;
  void ctx.methods.sessionHost(parentSessionId).submit({
    requestId: randomUUID(),
    message: `[恢复后待处理的直属子会话]\n${JSON.stringify(pending)}\n请逐个处理：决定用 session_send 唤醒继续，还是用 session_manage（action: destroy）销毁清理，并简述理由。`,
    queue: "followUp",
    internalNotification: { source: "gateway-recovery", event: "pending-children" },
  }, false).then((submission) => {
    if (!submission.accepted) throw new Error(submission.error);
  }).catch((cause) => {
    console.error(`[${new Date().toISOString()}] Recovery could not notify ${parentSessionId} of pending children.`, cause);
  });
}
