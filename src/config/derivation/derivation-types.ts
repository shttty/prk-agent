import type { ThinkingLevel } from "@earendil-works/pi-agent-core";
import type { AgentSession } from "@earendil-works/pi-coding-agent";
import type { ToolMode } from "../session/session-options.ts";
import type { DelegationLevel, DelegationPolicy } from "../session/delegation-levels.ts";
import type { CapabilitySwitches } from "../capabilities/capability-types.ts";

export const DEFAULT_DERIVED_INSTRUCTIONS =
  "Your parent planned the overall work; this piece is yours. Resolve what the repo and tools can answer; message your parent only for decisions you cannot derive or blockers, not progress." +
  " Keep using tools until you submit session_result; do not stop at a plan or a promise, and if blocked, submit what you tried and exactly what prevents progress." +
  " Write the result for your parent: give the minimum useful conclusion and evidence, not a tool log.";
export const DEFAULT_MAX_DERIVATION_DEPTH = 3;
export const DEFAULT_DERIVATION_ROLE = "task";

export type DerivationRole = {
  readonly description?: string;
  readonly model?: string;
  readonly thinkingLevel?: ThinkingLevel;
  readonly toolMode?: ToolMode;
  readonly isolated?: boolean;
  readonly delegation?: DelegationLevel;
  readonly instructions?: string;
  readonly capabilities?: CapabilitySwitches;
  /** Role names this role's sessions may spawn; omitted means any, empty means none. */
  readonly spawns?: readonly string[];
};

export const DEFAULT_DERIVATION_ROLES: Readonly<Record<string, DerivationRole>> = Object.freeze({
  [DEFAULT_DERIVATION_ROLE]: Object.freeze({
    description: "A slice of work: done directly, or split into independent parts across child sessions, then integrated and verified.",
    instructions: "Split off only independent parts that each need more than a handful of calls; keep small or coupled work. Give each child its own branch, then integrate, run the checks and submit one result.",
    spawns: Object.freeze(["small", "task"]),
  }),
  small: Object.freeze({
    description: "Strictly mechanical edits or data collection, low reasoning. Brief it with explicit steps and a concrete done check.",
    instructions: "Do exactly what the assignment specifies; report anything that needs judgment.",
    toolMode: "direct",
    spawns: Object.freeze([]),
  }),
  research: Object.freeze({
    description: "Read-only investigation, log inspection, and fact-finding. Brief it with the question and scope; returns concise evidence.",
    instructions: "Investigate the assigned question and gather concrete evidence with file:line or command outputs. Do not edit project files or make unrelated changes; submit a concise answer via session_result.",
    toolMode: "direct",
    isolated: false,
    spawns: Object.freeze([]),
  }),
});

export interface DerivationConfig {
  readonly defaultToolMode?: ToolMode;
  readonly defaultIsolated?: boolean;
  readonly maxDepth?: number;
  readonly defaultInstructions?: string;
  readonly defaultCapabilities?: CapabilitySwitches;
  readonly roles?: Readonly<Record<string, DerivationRole>>;
  readonly delegationPolicies?: Readonly<Record<string, DelegationPolicy>>;
}

export interface ResolvedDerivationConfig extends DerivationConfig {
  readonly roles: Readonly<Record<string, DerivationRole>>;
  readonly delegationPolicies: Readonly<Record<string, DelegationPolicy>>;
}

/** `/api/derivation` POST body: the whole derivation table plus the global `session.delegation`. */
export interface DerivationChange<T extends DerivationConfig = DerivationConfig> {
  readonly derivation: T;
  readonly delegation: DelegationLevel;
}

export interface DerivationSettings extends DerivationChange<ResolvedDerivationConfig> {
  readonly defaults: {
    readonly delegation: DelegationLevel;
    readonly delegationPolicies: Readonly<Record<string, DelegationPolicy>>;
    readonly defaultToolMode: ToolMode;
    readonly defaultIsolated: boolean;
    readonly maxDepth: number;
    readonly defaultInstructions: string;
    readonly roles: Readonly<Record<string, DerivationRole>>;
  };
}

export interface DerivationModelRequest {
  readonly model?: string;
  readonly thinkingLevel?: ThinkingLevel;
  readonly role?: string;
  readonly lifecycle: "temporary" | "persistent" | "user";
}

export type ParentModel = {
  readonly model: NonNullable<AgentSession["model"]>;
  readonly thinkingLevel: AgentSession["thinkingLevel"];
};

export type DerivationModelSelection = ParentModel & { readonly instructions?: string };
