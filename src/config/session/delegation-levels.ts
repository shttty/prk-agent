export type DelegationLevel = string;

export type DelegationPolicy = {
  readonly scope: "main" | "session";
  readonly description?: string;
  readonly prompt: string;
  /** Omitted means unrestricted; an empty list allows no roles. */
  readonly spawns?: readonly string[];
};

export type DelegationSettings = {
  readonly scope: DelegationPolicy["scope"];
  readonly delegation: DelegationLevel;
  readonly delegationPolicies: Readonly<Record<string, DelegationPolicy>>;
};

export const DEFAULT_DELEGATION_LEVEL: DelegationLevel = "eager";
export const DEFAULT_MAIN_DELEGATION_LEVEL: DelegationLevel = "triage";

export const DEFAULT_DELEGATION_POLICIES = Object.freeze({
  gated: Object.freeze({
    scope: "session",
    prompt: "Delegate only when the user, an applicable AGENTS.md, or a skill explicitly requires it. Otherwise work directly.",
  }),
  restrained: Object.freeze({
    scope: "session",
    prompt: "Scope the work yourself. Delegate only if at least two independent slices each take more than a handful of calls, or the reading would overwhelm context. Handle a single slice yourself unless its reading exceeds that budget.",
  }),
  eager: Object.freeze({
    scope: "session",
    prompt: "Set the scope and cross-slice contracts yourself, then delegate substantial work even when it has only one slice. Work directly only for single-file edits around 30 lines or less, direct questions that need no code changes, or commands the user explicitly asks you to run yourself. Delegate research on unfamiliar code.",
  }),
  always: Object.freeze({
    scope: "session",
    prompt: "Keep design, task breakdown, diff review, and integration. Delegate even small work: use task for substantial work, small for mechanical edits, and a research child for unfamiliar code. Handle only conversational questions and commands the user explicitly asks you to run yourself.",
  }),
  triage: Object.freeze({
    scope: "main",
    prompt: "Keep main responsive. For multi-step reading, log inspection, research, or any tool turn expected to block for more than 5 seconds, spawn a temporary small or research child session via session_spawn instead of blocking main. For real project development or persistent work, hand off to a top-level project session (prefer an existing session via session_send; use session_open only when needed).",
    spawns: Object.freeze(["small", "research"]),
  }),
}) satisfies Readonly<Record<string, DelegationPolicy>>;

export type BuiltinDelegationId = keyof typeof DEFAULT_DELEGATION_POLICIES;
