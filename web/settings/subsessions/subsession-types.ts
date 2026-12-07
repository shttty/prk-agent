import type { CapabilitySwitches, DelegationLevel, DelegationPolicy, DerivationSettings } from "../../../src/gateway/wire/web-types.ts";

/** One sub-session role as configured: every field is optional and falls back to the parent session or the defaults. */
export type RoleConfig = { description?: string; model?: string; thinkingLevel?: string; toolMode?: "code" | "direct"; isolated?: boolean; delegation?: DelegationLevel; instructions?: string; capabilities?: Record<string, boolean>; spawns?: readonly string[] };

export type ToolModeChoice = "" | "code" | "direct";

/** The settings draft shared by the defaults, role and policy editors. */
export type DerivationDraft = { delegation: DelegationLevel; delegationPolicies: Readonly<Record<string, DelegationPolicy>>; defaultToolMode: ToolModeChoice; defaultIsolated: boolean; maxDepth: number; defaultInstructions: string; defaultCapabilities: CapabilitySwitches };

/** The Gateway's own defaults (`/derivation` `defaults`), with its built-in roles. */
export type DerivationDefaults = DerivationSettings["defaults"];

export type ModelOption = { value: string; label?: string; provider?: string; thinkingLevels?: readonly string[] };

export type RoleEditorState = { mode: "create" | "edit"; name: string; originalName: string; role: RoleConfig; builtin?: boolean };

export type DelegationPolicyEditorState = { id: string; policy: DelegationPolicy } | { id?: undefined };
