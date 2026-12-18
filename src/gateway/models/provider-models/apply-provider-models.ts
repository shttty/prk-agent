import { isDeepStrictEqual } from "node:util";
import { MODEL_THINKING_LEVELS } from "@earendil-works/pi-ai/providers/model-schema";
import type { HostContext } from "../../host/host-state.ts";
import { WireError } from "../../wire/create-error.ts";
import { object } from "../../wire/is-record.ts";
import { saveModelsDocument } from "../save-models-document.ts";
import { modelFields } from "./model-fields.ts";
import { openModelSource } from "./open-model-source.ts";
import type { ProviderModelFields, ProviderModelsChange } from "./provider-model-types.ts";

export async function providerModelsApply(ctx: HostContext, { providerId, changes }: ProviderModelsChange) {
  const { runtime, document, source, api } = await openModelSource(ctx, providerId);
  const models = source.models ??= [];
  for (const change of changes) {
    const { id, before } = change;
    const matches = models.filter(model => model.id === id);
    const overrides = object(source.modelOverrides) ? source.modelOverrides : undefined;
    const override = overrides && Object.hasOwn(overrides, id) ? overrides[id] : undefined;
    if (override !== undefined && !object(override)) throw conflict();
    if (!("remove" in change) && !before) {
      const { fields } = change;
      if (!source.baseUrl || matches.length || change.api !== api || runtime.getModel(providerId, id)) throw conflict();
      models.push({ id, ...fields });
      if (override) patch(override, fields);
      continue;
    }
    const model = runtime.getModel(providerId, id);
    const [definition] = matches;
    if (!definition || matches.length !== 1 || !model || model.api !== change.api || !isDeepStrictEqual(before, modelFields(model))) throw conflict();
    if ("remove" in change) {
      if (change.hasOverride !== (override !== undefined)) throw conflict();
      models.splice(models.indexOf(definition), 1);
      if (overrides && change.hasOverride) delete overrides[id];
    } else patch(override ?? definition, change.fields, before, definition);
  }
  return saveModelsDocument(ctx, providerId, document);
}

// Pi applies modelOverrides last. Only update changed fields, preserving extra cost and mapping keys.
function patch(target: Record<string, unknown>, fields: ProviderModelFields, before?: ProviderModelFields, definition?: Record<string, unknown>) {
  for (const key of ["contextWindow", "maxTokens", "input", "reasoning"] as const) {
    if (!isDeepStrictEqual(fields[key], before?.[key])) target[key] = fields[key];
  }
  if (!isDeepStrictEqual(fields.thinkingLevelMap, before?.thinkingLevelMap)) {
    const map = object(target.thinkingLevelMap) ? target.thinkingLevelMap : {};
    for (const key of MODEL_THINKING_LEVELS) {
      const next = fields.thinkingLevelMap[key];
      if (before && next === before.thinkingLevelMap[key]) continue;
      if (next !== undefined) map[key] = next;
      else {
        // Omitted = use the API default. A merged override would expose the old definition.
        delete map[key];
        if (object(definition?.thinkingLevelMap)) delete definition.thinkingLevelMap[key];
      }
    }
    target.thinkingLevelMap = map;
  }
  if (fields.cost && !isDeepStrictEqual(fields.cost, before?.cost)) {
    const cost = object(target.cost) ? target.cost : {};
    for (const key of ["input", "output", "cacheRead", "cacheWrite"] as const) {
      if (fields.cost[key] !== before?.cost?.[key] || !target.cost) cost[key] = fields.cost[key];
    }
    if (!isDeepStrictEqual(fields.cost.tiers, before?.cost?.tiers)) {
      const tiers = Array.isArray(cost.tiers) ? cost.tiers : [];
      cost.tiers = (fields.cost.tiers ?? []).map((tier, index) => ({
        ...(tiers.length === fields.cost?.tiers?.length ? tiers[index] : tiers.find(item => item.inputTokensAbove === tier.inputTokensAbove)), ...tier,
      }));
    }
    target.cost = cost;
  }
}

function conflict() {
  return new WireError("CONFLICT", "PROVIDER_MODEL_CONFLICT");
}
