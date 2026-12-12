import type { HostContext } from "../host-types.ts";
import { hasManagedBackgroundWork } from "../operations/has-managed-background-work.ts";
import type { UserWait } from "../../extension-ui/ui-types.ts";

export type SessionAttention = UserWait & { readonly stopped?: true; readonly retryPending?: true; readonly background?: true };

export function readAttention(ctx: HostContext): SessionAttention {
  if (ctx.closing) return {};
  const background = hasManagedBackgroundWork(ctx.options);
  const cells = ctx.kernel?.getSnapshot().activeCells ?? [];
  // A managed child can itself be waiting; only count work known to be executing in this session.
  const concurrent = cells.length > 0 && (ctx.state === "running"
    || cells.some((cell) => cell.status === "running" && !cell.waitingForAsk)
    || hasManagedBackgroundWork({ terminals: ctx.options.terminals }));
  return {
    ...(background ? { background: true } : {}),
    ...ctx.options.extensionUi?.userWait(concurrent ? cells : []),
    ...(ctx.retryGrace ? { retryPending: true } : ctx.stopped ? { stopped: true } : {}),
  };
}
