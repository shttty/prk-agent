import { getBuiltinModels, getBuiltinProviders } from "@earendil-works/pi-ai/providers/all";
import { MODEL_THINKING_LEVELS } from "@earendil-works/pi-ai/providers/model-schema";
import type { HostContext } from "../../host/host-state.ts";
import type { ProviderModelsList, ModelTemplate } from "./provider-model-types.ts";
import { openModelSource } from "./open-model-source.ts";
import { modelFields } from "./model-fields.ts";

export async function providerModelsList(ctx: HostContext, providerId: string): Promise<ProviderModelsList> {
  const { runtime, document, api, discoverable, source } = await openModelSource(ctx, providerId);
  const configured = (source.models ?? []).map(({ id }) => {
    const model = typeof id === "string" && runtime.getModel(providerId, id);
    if (!model) throw new Error("MODEL_CATALOG_STALE");
    return { id: model.id, api: model.api, fields: modelFields(model), hasOverride: Object.hasOwn(source.modelOverrides ?? {}, model.id) };
  });

  const templates: ModelTemplate[] = [];
  for (const provider of getBuiltinProviders()) {
    for (const model of getBuiltinModels(provider)) {
      templates.push({ provider, id: model.id, api: model.api, fields: modelFields(model), builtin: true });
    }
  }
  for (const [provider, config] of Object.entries(document.providers)) {
    for (const { id } of config.models ?? []) {
      const model = typeof id === "string" && runtime.getModel(provider, id);
      if (model) templates.push({ provider, id: model.id, api: model.api, fields: modelFields(model), builtin: false });
    }
  }
  return { api, discoverable, levels: MODEL_THINKING_LEVELS, configured, templates };
}
