import { getSupportedThinkingLevels } from "@earendil-works/pi-ai";
import { saveModelDefault } from "../../sessions/session-settings/save-model-default.ts";
import type { HostContext } from "../host/host-state.ts";
import { saveSessionDefaults } from "../session-settings/save-session-defaults.ts";
import { WireError } from "../wire/create-error.ts";
import type { ModelDefaultsChange, ModelDefaultsSettings } from "./model-types.ts";
import { requireDefaultModel } from "./require-default-model.ts";

export function modelDefaultsSet(ctx: HostContext, change: ModelDefaultsChange): Promise<ModelDefaultsSettings> {
  return ctx.methods.exclusive(async () => {
    if ("automatic" in change) {
      const { model, thinkingLevel } = change.automatic;
      if (model) {
        const selected = await requireDefaultModel(ctx, model);
        if (thinkingLevel && !getSupportedThinkingLevels(selected).includes(thinkingLevel)) {
          throw new WireError("INVALID_REQUEST", `${model} does not support thinking level ${thinkingLevel}.`, { reason: "thinking-level-unsupported", model, thinkingLevel });
        }
      }
      await saveSessionDefaults(ctx, { automaticDefaults: change.automatic });
    } else {
      const choice = "model" in change.manual ? await requireDefaultModel(ctx, change.manual.model) : change.manual.thinkingLevel;
      await saveModelDefault(ctx.host.paths.agentDir, choice);
    }
    return ctx.methods.modelDefaultsGet();
  });
}
