import type { HostContext } from "../host/host-state.ts";
import type { ModelCatalog } from "./model-types.ts";
import { clampThinkingLevel, getSupportedThinkingLevels } from "@earendil-works/pi-ai";
import { openModelDefaults } from "../../sessions/session-settings/open-model-defaults.ts";
import { supportsSpeed } from "../../sessions/session-settings/supports-speed.ts";

export async function modelCatalog(ctx: HostContext): Promise<ModelCatalog> {
  const runtime = await ctx.methods.sharedModelRuntime();
  const available = runtime.getAvailableSnapshot();
  const settings = openModelDefaults(ctx.host.paths.agentDir);
  const provider = settings.getDefaultProvider();
  const id = settings.getDefaultModel();
  const saved = available.find((model) => model.provider === provider && model.id === id);
  const level = saved && (settings.getModelThinkingLevel(saved.provider, saved.id) ?? settings.getDefaultThinkingLevel());
  return {
    models: available.map((model) => ({
      value: `${model.provider}/${model.id}`, label: model.name || model.id, provider: model.provider,
      thinkingLevels: getSupportedThinkingLevels(model), contextWindow: model.contextWindow,
      ...(supportsSpeed(model) ? { supportsSpeed: true } : {}),
    })),
    ...(saved ? { defaultModel: `${saved.provider}/${saved.id}` } : {}),
    ...(saved && level ? { defaultThinkingLevel: clampThinkingLevel(saved, level) } : {}),
  };
}
