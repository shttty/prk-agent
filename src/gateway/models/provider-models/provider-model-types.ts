import type { ModelCostRates, ModelCostTier, ModelInputModality, ModelThinkingLevel, ThinkingLevelMap } from "@earendil-works/pi-ai";

export type ProviderModelFields = {
  contextWindow: number;
  maxTokens: number;
  input: ModelInputModality[];
  reasoning: boolean;
  thinkingLevelMap: ThinkingLevelMap;
  cost?: ModelCostRates & { tiers?: ModelCostTier[] };
};
export type ProviderModel = { id: string; api: string; fields: ProviderModelFields };
export type ModelTemplate = ProviderModel & { provider: string; builtin: boolean };
export type ProviderModelsList = {
  api: string;
  levels: readonly ModelThinkingLevel[];
  configured: (ProviderModel & { hasOverride: boolean })[];
  templates: ModelTemplate[];
  discoverable: boolean;
};
export type ProviderModelsChange = {
  providerId: string;
  changes: ((ProviderModel & { before?: ProviderModelFields })
    | { id: string; api: string; before: ProviderModelFields; remove: true; hasOverride: boolean })[];
};
export type ProviderModelsDiscovery = { ids: string[] } | { code: "unavailable" };
