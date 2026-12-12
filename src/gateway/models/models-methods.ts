import type { sharedModelRuntime } from "./load-model-runtime.ts";
import type { runtimeBase } from "./load-runtime-dependencies.ts";
import type { modelCatalog } from "./list-models.ts";
import type { modelCatalogRefresh } from "./list-refreshed-models.ts";
import type { modelDefaultsGet } from "./read-model-defaults.ts";
import type { modelDefaultsSet } from "./save-model-defaults.ts";

type WithoutContext<T> = T extends (ctx: never, ...args: infer A) => infer R ? (...args: A) => R : never;

export interface ModelsMethods {
  sharedModelRuntime: WithoutContext<typeof sharedModelRuntime>;
  runtimeBase: WithoutContext<typeof runtimeBase>;
  modelCatalog: WithoutContext<typeof modelCatalog>;
  modelCatalogRefresh: WithoutContext<typeof modelCatalogRefresh>;
  modelDefaultsGet: WithoutContext<typeof modelDefaultsGet>;
  modelDefaultsSet: WithoutContext<typeof modelDefaultsSet>;
}
