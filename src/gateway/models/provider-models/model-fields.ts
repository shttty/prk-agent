import { getSupportedThinkingLevels, type Api, type Model, type ModelCostRates } from "@earendil-works/pi-ai";
import { MODEL_THINKING_LEVELS } from "@earendil-works/pi-ai/providers/model-schema";
import type { ProviderModelFields } from "./provider-model-types.ts";

// Copy only editable fields: model headers, URLs and provider-specific metadata stay in the Gateway.
export function modelFields(model: Model<Api>): ProviderModelFields {
  const { contextWindow, maxTokens, input, reasoning, cost } = model;
  const thinkingLevelMap: ProviderModelFields["thinkingLevelMap"] = {};
  const supported = getSupportedThinkingLevels(model);
  for (const level of MODEL_THINKING_LEVELS) {
    const value = model.thinkingLevelMap?.[level];
    if (value !== undefined) thinkingLevelMap[level] = value;
    else if (reasoning && !supported.includes(level)) thinkingLevelMap[level] = null;
  }
  return {
    contextWindow, maxTokens, input, reasoning, thinkingLevelMap,
    cost: { ...rates(cost), tiers: (cost.tiers ?? []).map(tier => ({ ...rates(tier), inputTokensAbove: tier.inputTokensAbove })) },
  };
}

function rates({ input, output, cacheRead, cacheWrite }: ModelCostRates) {
  return { input, output, cacheRead, cacheWrite };
}
