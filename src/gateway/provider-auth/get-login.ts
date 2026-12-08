import type { HostContext } from "../host/host-state.ts";
import type { ProviderLoginSnapshot } from "./auth-types.ts";
import { WireError } from "../wire/create-error.ts";
import { pruneFlows } from "./prune-flows.ts";
import { snapshotFlow } from "./snapshot-flow.ts";

export function providerAuthLoginGet(ctx: HostContext, loginId: string): ProviderLoginSnapshot {
  pruneFlows(ctx.providerAuth);
  const flow = ctx.providerAuth.flows.get(loginId);
  if (!flow) throw new WireError("NOT_FOUND", `Unknown login flow: ${loginId}`);
  return snapshotFlow(flow);
}
