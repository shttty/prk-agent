import type { HostContext } from "../host/host-state.ts";
import type { ProviderAuthLoginRespondInput, ProviderLoginSnapshot } from "./auth-types.ts";
import { INITIAL_WAIT_MS } from "./auth-constants.ts";
import { WireError } from "../wire/create-error.ts";
import { snapshotFlow } from "./snapshot-flow.ts";
import { waitForStep } from "./wait-for-step.ts";

export async function providerAuthLoginRespond(ctx: HostContext, input: ProviderAuthLoginRespondInput): Promise<ProviderLoginSnapshot> {
  const flow = ctx.providerAuth.flows.get(input.loginId);
  if (!flow) throw new WireError("NOT_FOUND", `Unknown login flow: ${input.loginId}`);
  if (flow.finishedAt !== undefined) {
    throw new WireError("CONFLICT", "Login flow has already finished.");
  }
  const pending = flow.pendingPrompt;
  if (!pending || pending.promptId !== input.promptId) {
    throw new WireError("CONFLICT", "Login flow is not waiting for that prompt.");
  }
  // Pi resolves auth.json values as config expressions. Only the manual provider's key is literal.
  pending.resolve(flow.literalKey ? input.value.replaceAll("$", "$$$$").replace(/^!/u, "$!") : input.value);
  await waitForStep(flow, INITIAL_WAIT_MS);
  return snapshotFlow(flow);
}
