import type { ProviderAuthEvent, ProviderAuthPrompt, ProviderAuthType, ProviderLoginStatus } from "./auth-types.ts";

export interface PendingPrompt {
  readonly promptId: string;
  readonly prompt: ProviderAuthPrompt;
  readonly resolve: (value: string) => void;
  readonly reject: (error: Error) => void;
  readonly cleanup: () => void;
}

export interface LoginFlowRecord {
  readonly loginId: string;
  readonly providerId: string;
  readonly providerName: string;
  readonly type: ProviderAuthType;
  readonly literalKey?: boolean;
  readonly startedAt: string;
  updatedAt: string;
  finishedAt?: string;
  finishedMs?: number;
  status: ProviderLoginStatus;
  nextSeq: number;
  events: ProviderAuthEvent[];
  pendingPrompt: PendingPrompt | null;
  error?: string;
  catalogWarning?: string;
  cancelled: boolean;
  timedOut: boolean;
  readonly controller: AbortController;
  timer?: ReturnType<typeof setTimeout>;
  readonly waiters: Set<() => void>;
  done: Promise<void>;
}

export interface ProviderAuthState {
  flows: Map<string, LoginFlowRecord>;
  activeByProvider: Map<string, string>;
}
