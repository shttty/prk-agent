import { randomUUID } from "node:crypto";
import { projectProviderSource } from "./project-provider-source.ts";
import { readModelsDocument } from "../models/read-models-document.ts";
import type { HostContext } from "../host/host-state.ts";
import type { LoginFlowRecord } from "./auth-state.ts";
import type { ProviderAuthLoginStartInput, ProviderLoginSnapshot } from "./auth-types.ts";
import { INITIAL_WAIT_MS, LOGIN_TIMEOUT_MS } from "./auth-constants.ts";
import { WireError } from "../wire/create-error.ts";
import { pruneFlows } from "./prune-flows.ts";
import { runLoginFlow } from "./run-login-flow.ts";
import { snapshotFlow } from "./snapshot-flow.ts";
import { waitForStep } from "./wait-for-step.ts";

export async function providerAuthLoginStart(ctx: HostContext, input: ProviderAuthLoginStartInput): Promise<ProviderLoginSnapshot> {
  pruneFlows(ctx.providerAuth);
  const runtime = await ctx.methods.sharedModelRuntime();
  const custom = projectProviderSource(ctx, readModelsDocument(ctx.host.paths.agentDir), input.providerId);
  if (custom?.keyProtected) throw new WireError("CONFLICT", "PROVIDER_KEY_PROTECTED");
  const provider = runtime.getProvider(input.providerId);
  if (!provider) throw new WireError("NOT_FOUND", `Unknown provider: ${input.providerId}`);
  if (input.type === "oauth" && !provider.auth.oauth) {
    throw new WireError("INVALID_REQUEST", `Provider ${input.providerId} does not support OAuth login.`);
  }
  if (input.type === "api_key" && !provider.auth.apiKey?.login) {
    throw new WireError("INVALID_REQUEST", `Provider ${input.providerId} does not support interactive API key login.`);
  }
  const existing = ctx.providerAuth.activeByProvider.get(input.providerId);
  if (existing) {
    throw new WireError("CONFLICT", `A login is already in progress for ${provider.name || input.providerId}.`, { activeLoginId: existing });
  }

  const loginId = randomUUID();
  const now = new Date().toISOString();
  const flow: LoginFlowRecord = {
    loginId,
    providerId: provider.id,
    providerName: provider.name || provider.id,
    type: input.type,
    literalKey: !!custom && input.type === "api_key",
    startedAt: now,
    updatedAt: now,
    status: "running",
    nextSeq: 1,
    events: [],
    pendingPrompt: null,
    cancelled: false,
    timedOut: false,
    controller: new AbortController(),
    waiters: new Set(),
    done: Promise.resolve(),
  };
  flow.timer = setTimeout(() => {
    if (flow.finishedAt !== undefined) return;
    flow.timedOut = true;
    flow.controller.abort(new Error("Login timed out."));
  }, LOGIN_TIMEOUT_MS);
  flow.timer.unref?.();

  ctx.providerAuth.flows.set(loginId, flow);
  ctx.providerAuth.activeByProvider.set(provider.id, loginId);
  flow.done = runLoginFlow(ctx, flow);
  await waitForStep(flow, INITIAL_WAIT_MS);
  return snapshotFlow(flow);
}
