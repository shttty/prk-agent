import type { HostContext } from "../host/host-state.ts";

export async function closeProviderAuth(ctx: HostContext): Promise<void> {
  const active: Promise<void>[] = [];
  for (const flow of ctx.providerAuth.flows.values()) {
    if (flow.timer) {
      clearTimeout(flow.timer);
      flow.timer = undefined;
    }
    if (flow.finishedAt === undefined) {
      flow.cancelled = true;
      flow.controller.abort(new Error("Gateway is shutting down."));
      active.push(flow.done);
    }
  }
  if (active.length) await Promise.allSettled(active);
  ctx.providerAuth.activeByProvider.clear();
  ctx.providerAuth.flows.clear();
  const runtime = ctx.models.resolvedModelRuntime;
  if (runtime) await runtime.settleCredentialWrites().catch(() => undefined);
}
