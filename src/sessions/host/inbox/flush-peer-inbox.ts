import type { HostContext } from "../host-types.ts";
import { describeError } from "../../../diagnostics/session-errors/describe-error.ts";
import { createOperation } from "../operations/create-operation.ts";
import { settle } from "../operations/settle-operation.ts";
import { setState } from "../operations/set-host-state.ts";
import { invoke } from "../input/invoke.ts";
import { confirmPeerStart } from "./confirm-peer-start.ts";
import { preparePeerEntry } from "./prepare-peer-entry.ts";
import { refused } from "./refused.ts";
import { removeInboxPeers } from "./remove-inbox-peers.ts";

export function flushPeerInbox(ctx: HostContext): boolean {
  if (ctx.active || ctx.pendingCompaction || ctx.closing || ctx.reloading || !ctx.session.isIdle) return false;
  const batch = ctx.inbox.map(({ message }) => message);
  const [first] = batch;
  if (!first) return false;
  const operation = createOperation(ctx);
  operation.notificationOnly = batch.every((peer) => peer.statusNotice);
  operation.peerStartId = first.messageId;
  operation.pending = 1;
  for (const { messageId } of batch) operation.requestIds.add(`session-message:${messageId}`);
  const { type: _, ...message } = preparePeerEntry(batch);
  ctx.active = operation;
  setState(ctx, "running");
  void run();
  return true;

  async function run(): Promise<void> {
    try {
      const start = () => operation.cancelled ? Promise.resolve() : ctx.session.sendCustomMessage(message, { triggerTurn: true });
      const submit = () => invoke(ctx, false, start);
      await (ctx.options.extensionHandlers ? ctx.options.extensionHandlers.run(submit) : submit());
    } catch (error) {
      operation.error = describeError(error, ctx.sessionOptions);
    } finally {
      confirmPeerStart(ctx);
      if (operation.peerStartId && !operation.cancelled) {
        operation.error ??= "SDK did not commit the peer message.";
        removeInboxPeers(ctx, new Set(batch.map(({ messageId }) => messageId)));
        refused(ctx, batch, operation.error);
      }
      operation.pending -= 1;
      void settle(ctx, operation);
    }
  }
}
