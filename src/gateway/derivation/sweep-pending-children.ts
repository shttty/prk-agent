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
    message: `[Pending children after recovery]\n${JSON.stringify(pending)}\nFor each child, resume with session_send or clean up with session_manage with action "destroy". Briefly explain each choice.`,
    queue: "followUp",
    internalNotification: { source: "gateway-recovery", event: "pending-children" },
  }, false).then((submission) => {
    if (!submission.accepted) throw new Error(submission.error);
  }).catch((cause) => {
    console.error(`[${new Date().toISOString()}] Recovery could not notify ${parentSessionId} of pending children.`, cause);
  });
}
