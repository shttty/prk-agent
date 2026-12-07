import type { HostContext } from "../host-types.ts";
import { hasManagedBackgroundWork } from "../operations/has-managed-background-work.ts";
import type { UserWait } from "../../extension-ui/ui-types.ts";

export type SessionAttention = UserWait & { readonly stopped?: true; readonly retryPending?: true; readonly background?: true };

export function readAttention(ctx: HostContext): SessionAttention {
  if (ctx.closing) return {};
  const background = hasManagedBackgroundWork(ctx.options);
  return {
    ...(background ? { background: true } : {}),
    ...ctx.options.extensionUi?.userWait(),
    ...(ctx.retryGrace ? { retryPending: true } : ctx.stopped ? { stopped: true } : {}),
  };
}
