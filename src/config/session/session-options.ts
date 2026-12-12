import type { ThinkingLevel } from "@earendil-works/pi-agent-core";
import type { SpeedLevel } from "../../sessions/session-settings/speed-level.ts";
import type { SendMode } from "../../gateway/wire/wire-types.ts";
import type { CapabilitySwitches } from "../capabilities/capability-types.ts";
import { DEFAULT_DELEGATION_LEVEL } from "./delegation-levels.ts";

export const TOOL_MODES = ["code", "direct"] as const;
export type ToolMode = (typeof TOOL_MODES)[number];
export type ModelDefaults = { readonly model?: string; readonly thinkingLevel?: ThinkingLevel };

/** Gateway-owned defaults; each runtime receives its own explicit options. */
export const DEFAULT_SESSION_OPTIONS = Object.freeze({
  /** Gateway session history (Pi JSONL); relative paths resolve against the PRK home. */
  historyDir: "sessions" as string,
  /** Hand-written soul/persona layer; "" = none. Relative to the PRK home. */
  soulFile: "" as string,
  workerTools: "code" as ToolMode,
  delegation: DEFAULT_DELEGATION_LEVEL,
  localTools: false,
  toolTitle: true,
  defaultSpeed: "standard" as SpeedLevel,
  automaticDefaults: Object.freeze<ModelDefaults>({}),
  capabilities: Object.freeze({}) as CapabilitySwitches,
  idleTimeoutMs: 30 * 60 * 1000,
  /** `ask` tool: after this many ms an unanswered dialog auto-selects each question's recommended option; 0 = wait indefinitely. */
  askTimeoutMs: 0,
  providerRetryGraceMs: 2500,
  shakeKeepTokens: 4_000,
  shakeBlockTokens: 400,
  idleCheckIntervalMs: 1000,
  recentOperationsMax: 64,
  inboxMaxMessages: 32,
  inboxMaxChars: 131072,
  maxMessageChars: 16384,
  rememberedNoReplyMax: 4096,
  rememberedRepliesMax: 4096,
  noExtensions: true,
  noSkills: false,
  noPromptTemplates: true,
  noThemes: true,
  noContextFiles: true,
  bootstrapNoSkills: false,
  hostExpandPromptTemplates: true,
  expectReplyForNewMessages: true,
  expectReplyForReplies: false,
  defaultDerivedLifecycle: "temporary" as "temporary" | "persistent",
  defaultSendMode: "auto" as SendMode,
  defaultExportFormat: "jsonl" as "jsonl" | "html",
  errorDetailChars: 8000,
  errorStackLines: 40,
  errorLookbackMessages: 3,
});

export type SessionOptions = {
  readonly [K in keyof typeof DEFAULT_SESSION_OPTIONS]: (typeof DEFAULT_SESSION_OPTIONS)[K] extends number
    ? number : (typeof DEFAULT_SESSION_OPTIONS)[K] extends boolean ? boolean : (typeof DEFAULT_SESSION_OPTIONS)[K];
};

export type ToolTitleSettings = { enabled: boolean };
