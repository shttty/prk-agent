import type { MainSpaceConfig } from "../../../src/gateway/wire/web-types.ts";
import { ALL_THINKING } from "../select/thinking-constants.ts";
import type { MainSpaceDraft } from "./main-space-types.ts";

export function buildMainSpacePayload(draft: MainSpaceDraft): MainSpaceConfig {
  const model = draft.model.trim();
  const requestedLevel = draft.thinkingLevel.trim();
  const thinkingLevel = ALL_THINKING.find((level) => level === requestedLevel);
  const defaultCwd = draft.defaultCwd.trim();
  const instructions = draft.instructions.trim();
  const capabilities = Object.keys(draft.capabilities).length > 0 ? { ...draft.capabilities } : undefined;
  return {
    delegation: draft.delegation,
    defaultSubscribe: draft.defaultSubscribe,
    ...(model ? { model } : {}),
    ...(thinkingLevel ? { thinkingLevel } : {}),
    ...(defaultCwd ? { defaultCwd } : {}),
    ...(capabilities ? { capabilities } : {}),
    ...(instructions ? { instructions: draft.instructions } : {}),
  };
}
