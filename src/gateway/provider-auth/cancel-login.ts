import type { HostContext } from "../host/host-state.ts";
import type { ProviderLoginSnapshot } from "./auth-types.ts";
import { INITIAL_WAIT_MS } from "./auth-constants.ts";
import { WireError } from "../wire/create-error.ts";
import { pruneFlows } from "./prune-flows.ts";
import { snapshotFlow } from "./snapshot-flow.ts";
import { waitForStep } from "./wait-for-step.ts";

export async function providerAuthLoginCancel(ctx: HostContext, loginId: string): Promise<ProviderLoginSnapshot> {
  const flow = ctx.providerAuth.flows.get(loginId);
  if (!flow) throw new WireError("NOT_FOUND", `Unknown login flow: ${loginId}`);
  if (flow.finishedAt === undefined) {
    flow.cancelled = true;
    flow.controller.abort(new Error("Login cancelled"));
    if (flow.pendingPrompt) {
      const pending = flow.pendingPrompt;
      flow.pendingPrompt = null;
      pending.cleanup();
      pending.reject(new Error("Login cancelled"));
    }
    await waitForStep(flow, INITIAL_WAIT_MS);
    if (flow.finishedAt === undefined) {
      const now = new Date();
      flow.status = "cancelled";
      flow.finishedAt = now.toISOString();
      flow.updatedAt = flow.finishedAt;
      flow.finishedMs = now.getTime();
      if (flow.timer) {
        clearTimeout(flow.timer);
        flow.timer = undefined;
      }
      if (ctx.providerAuth.activeByProvider.get(flow.providerId) === flow.loginId) {
        ctx.providerAuth.activeByProvider.delete(flow.providerId);
      }
      pruneFlows(ctx.providerAuth);
    }
  }
  return snapshotFlow(flow);
}
