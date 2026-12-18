import { MODEL_THINKING_LEVELS } from "@earendil-works/pi-ai/providers/model-schema";
import type { LimitsOptions } from "../../../config/limits/limits-options.ts";
import { object } from "../is-record.ts";
import { keys } from "../fields/has-only-fields.ts";
import { fieldText } from "../fields/is-field-text.ts";
import { routingIdentifier } from "../fields/is-routing-identifier.ts";
import { invalid } from "./reject-invalid-request.ts";

export function validateProviderModelsParams({ method }: { method: string }, p: Record<string, unknown>, limits: LimitsOptions): boolean {
  if (method !== "providerModelsList" && method !== "providerModelsDiscover" && method !== "providerModelsApply") return false;
  if (!routingIdentifier(p.providerId, limits)) return invalid();
  if (method !== "providerModelsApply") return keys(p, ["providerId"]) || invalid();
  if (!keys(p, ["providerId", "changes"]) || !Array.isArray(p.changes) || !p.changes.length) return invalid();
  const ids = new Set<string>();
  for (const change of p.changes) {
    if (!object(change) || !fieldText(change.id, limits.modelChars) || ids.has(change.id) || !fieldText(change.api, limits.identityChars)) return invalid();
    if (change.remove === true) {
      return (p.changes.length === 1 && keys(change, ["id", "api", "before", "remove", "hasOverride"])
        && typeof change.hasOverride === "boolean" && fields(change.before)) || invalid();
    }
    if (!keys(change, ["id", "api", "fields", "before"]) || !fields(change.fields)
      || (change.before !== undefined && !fields(change.before))) return invalid();
    ids.add(change.id);
  }
  return true;
}

function fields(value: unknown): boolean {
  if (!object(value) || !keys(value, ["contextWindow", "maxTokens", "input", "reasoning", "thinkingLevelMap", "cost"])
    || !positive(value.contextWindow) || !positive(value.maxTokens) || value.maxTokens > value.contextWindow || !Array.isArray(value.input) || !value.input.length
    || !value.input.every(item => item === "text" || item === "image") || typeof value.reasoning !== "boolean") return false;
  const map = value.thinkingLevelMap;
  if (!object(map) || !keys(map, MODEL_THINKING_LEVELS) || !Object.values(map).every(v => v === null || (typeof v === "string" && v.trim().length > 0))) return false;
  if (value.reasoning && MODEL_THINKING_LEVELS.every(level => map[level] === null || ((level === "xhigh" || level === "max") && map[level] === undefined))) return false;
  const cost = value.cost;
  if (cost === undefined) return true;
  if (!rates(cost, "tiers")) return false;
  if (cost.tiers === undefined) return true;
  let threshold = 0;
  if (!Array.isArray(cost.tiers)) return false;
  for (const tier of cost.tiers) {
    if (!rates(tier, "inputTokensAbove") || !positive(tier.inputTokensAbove) || tier.inputTokensAbove <= threshold) return false;
    threshold = tier.inputTokensAbove;
  }
  return true;
}

function positive(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
}

function rates(value: unknown, extra: string): value is Record<string, unknown> {
  const fields = ["input", "output", "cacheRead", "cacheWrite"];
  return object(value) && keys(value, [...fields, extra]) && fields.every(key => {
    const rate = value[key];
    return typeof rate === "number" && Number.isFinite(rate) && rate >= 0;
  });
}
