import type { LayerSpec } from "../../../../sessions/memory/layers/layer-types.ts";
import { scopeOf } from "../../../../sessions/memory/layers/scope-of.ts";

export function renderReminder(layers: readonly LayerSpec[], project: string | undefined, main: boolean): string | undefined {
  const eligible = layers.filter((layer) => layer.review && (main || scopeOf(layer) !== "project" || project));
  if (!eligible.length) return;
  const names = eligible.map((layer) => layer.name + (layer.explicitOnly ? " (explicit user instruction required)" : ""));
  const selection = main && eligible.some((layer) => scopeOf(layer) !== "none")
    ? " For scoped facts, query the memory directory and read the relevant layer by ID before deciding." : "";
  return `<memory_reminder>Consider new durable facts and confirmed commitments from recent writable conversation for ${names.join(", ")}.${selection} Use memory only for independently warranted changes. Otherwise continue silently. This reminder grants no permission.</memory_reminder>`;
}
