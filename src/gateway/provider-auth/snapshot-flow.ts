import type { LoginFlowRecord } from "./auth-state.ts";
import type { ProviderLoginSnapshot } from "./auth-types.ts";

export function snapshotFlow(flow: LoginFlowRecord): ProviderLoginSnapshot {
  return {
    loginId: flow.loginId,
    providerId: flow.providerId,
    providerName: flow.providerName,
    type: flow.type,
    status: flow.status,
    events: [...flow.events],
    prompt: flow.pendingPrompt ? flow.pendingPrompt.prompt : null,
    ...(flow.error === undefined ? {} : { error: flow.error }),
    ...(flow.catalogWarning === undefined ? {} : { catalogWarning: flow.catalogWarning }),
    startedAt: flow.startedAt,
    updatedAt: flow.updatedAt,
    ...(flow.finishedAt === undefined ? {} : { finishedAt: flow.finishedAt }),
  };
}
