import type { MainSpaceConfig } from "../../../src/gateway/wire/web-types.ts";
import type { MainSpaceDraft } from "./main-space-types.ts";

const THINKING_LEVELS = new Set(["off", "minimal", "low", "medium", "high", "xhigh", "max"]);

export function buildMainSpacePayload(draft: MainSpaceDraft): MainSpaceConfig {
  const model = draft.model.trim();
  const thinkingLevel = draft.thinkingLevel.trim();
  const defaultCwd = draft.defaultCwd.trim();
  const instructions = draft.instructions.trim();
  const capabilities = Object.keys(draft.capabilities).length > 0 ? { ...draft.capabilities } : undefined;
  return {
    delegation: draft.delegation,
    defaultSubscribe: draft.defaultSubscribe,
    ...(model ? { model } : {}),
    ...(thinkingLevel && THINKING_LEVELS.has(thinkingLevel) ? { thinkingLevel: thinkingLevel as NonNullable<MainSpaceConfig["thinkingLevel"]> } : {}),
    ...(defaultCwd ? { defaultCwd } : {}),
    ...(capabilities ? { capabilities } : {}),
    ...(instructions ? { instructions: draft.instructions } : {}),
  };
}
