import type { CapabilitySwitches, DelegationLevel, DerivationSettings } from "../../../src/gateway/wire/web-types.ts";

/** One sub-session role as configured: every field is optional and falls back to the parent session or the defaults. */
export type RoleConfig = { description?: string; model?: string; thinkingLevel?: string; toolMode?: "code" | "direct"; isolated?: boolean; delegation?: DelegationLevel; instructions?: string; capabilities?: Record<string, boolean>; spawns?: readonly string[] };

export type ToolModeChoice = "" | "code" | "direct";

/** The global defaults form. */
export type DerivationDraft = { delegation: DelegationLevel; defaultToolMode: ToolModeChoice; defaultIsolated: boolean; maxDepth: number; defaultInstructions: string; defaultCapabilities: CapabilitySwitches };

/** The Gateway's own defaults (`/derivation` `defaults`), with its built-in roles. */
export type DerivationDefaults = DerivationSettings["defaults"];

export type ModelOption = { value: string; label?: string; provider?: string; thinkingLevels?: readonly string[] };

export type RoleEditorState = { mode: "create" | "edit"; name: string; originalName: string; role: RoleConfig; builtin?: boolean };
