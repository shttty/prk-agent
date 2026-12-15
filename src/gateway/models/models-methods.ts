import type { sharedModelRuntime } from "./load-model-runtime.ts";
import type { runtimeBase } from "./load-runtime-dependencies.ts";
import type { modelCatalog } from "./list-models.ts";
import type { modelCatalogRefresh } from "./list-refreshed-models.ts";
import type { modelDefaultsGet } from "./read-model-defaults.ts";
import type { modelDefaultsSet } from "./save-model-defaults.ts";
import type { providerModelsList } from "./provider-models/list-provider-models.ts";
import type { providerModelsDiscover } from "./provider-models/discover-provider-models.ts";
import type { providerModelsApply } from "./provider-models/apply-provider-models.ts";

type WithoutContext<T> = T extends (ctx: never, ...args: infer A) => infer R ? (...args: A) => R : never;

export interface ModelsMethods {
  sharedModelRuntime: WithoutContext<typeof sharedModelRuntime>;
  runtimeBase: WithoutContext<typeof runtimeBase>;
  modelCatalog: WithoutContext<typeof modelCatalog>;
  modelCatalogRefresh: WithoutContext<typeof modelCatalogRefresh>;
  modelDefaultsGet: WithoutContext<typeof modelDefaultsGet>;
  modelDefaultsSet: WithoutContext<typeof modelDefaultsSet>;
  providerModelsList: WithoutContext<typeof providerModelsList>;
  providerModelsDiscover: WithoutContext<typeof providerModelsDiscover>;
  providerModelsApply: WithoutContext<typeof providerModelsApply>;
}
