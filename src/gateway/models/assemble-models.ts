import { sharedModelRuntime } from "./load-model-runtime.ts";
import { runtimeBase } from "./load-runtime-dependencies.ts";
import { modelCatalog } from "./list-models.ts";
import { modelCatalogRefresh } from "./list-refreshed-models.ts";
import { modelDefaultsGet } from "./read-model-defaults.ts";
import { modelDefaultsSet } from "./save-model-defaults.ts";
import { providerModelsList } from "./provider-models/list-provider-models.ts";
import { providerModelsDiscover } from "./provider-models/discover-provider-models.ts";
import { providerModelsApply } from "./provider-models/apply-provider-models.ts";
import type { HostContext } from "../host/host-state.ts";
import type { ModelsMethods } from "./models-methods.ts";

export function assembleModels(ctx: HostContext): ModelsMethods {
  return {
    sharedModelRuntime: sharedModelRuntime.bind(undefined, ctx),
    runtimeBase: runtimeBase.bind(undefined, ctx),
    modelCatalog: modelCatalog.bind(undefined, ctx),
    modelCatalogRefresh: modelCatalogRefresh.bind(undefined, ctx),
    modelDefaultsGet: modelDefaultsGet.bind(undefined, ctx),
    modelDefaultsSet: modelDefaultsSet.bind(undefined, ctx),
    providerModelsList: providerModelsList.bind(undefined, ctx),
    providerModelsDiscover: providerModelsDiscover.bind(undefined, ctx),
    providerModelsApply: providerModelsApply.bind(undefined, ctx),
  };
}
