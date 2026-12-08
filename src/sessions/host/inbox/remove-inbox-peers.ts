import type { HostContext } from "../host-types.ts";

export function removeInboxPeers(ctx: HostContext, messageIds: ReadonlySet<string>): boolean {
  const count = ctx.inbox.length;
  ctx.inbox = ctx.inbox.filter(({ message }) => {
    if (!messageIds.has(message.messageId)) return true;
    ctx.inboxChars -= message.body.length;
    return false;
  });
  return count !== ctx.inbox.length;
}
