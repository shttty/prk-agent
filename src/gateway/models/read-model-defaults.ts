import type { HostContext } from "../host/host-state.ts";
import type { ModelDefaultsSettings } from "./model-types.ts";
import { openModelDefaults } from "../../sessions/session-settings/open-model-defaults.ts";

export function modelDefaultsGet(ctx: HostContext): ModelDefaultsSettings {
  const settings = openModelDefaults(ctx.host.paths.agentDir);
  const provider = settings.getDefaultProvider();
  const id = settings.getDefaultModel();
  const thinkingLevel = settings.getDefaultThinkingLevel();
  return {
    manual: {
      ...(provider && id ? { model: `${provider}/${id}` } : {}),
      ...(thinkingLevel === undefined ? {} : { thinkingLevel }),
    },
    automatic: ctx.host.config.session.automaticDefaults,
  };
}
