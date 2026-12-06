import type { LayerSpec } from "../../sessions/memory/layers/layer-types.ts";

export const MEMORY_TOOL_NAME = "memory";

/** Tool description for the configured layers; `undefined` layers means the configuration could not be read. */
export function describeMemoryTool(layers: readonly LayerSpec[] | undefined): string {
  if (!layers) return "Save durable cross-task facts for future sessions. Memory is unavailable: localmemory.toml is invalid.";
  const targets = layers.map((layer) => `${layer.name}${layer.soft ? "(soft)" : ""}`).join(", ");
  return [
    "Save durable cross-task facts the environment does not self-describe (unwritten conventions, rationale, pitfalls, stable preferences); record dynamic lookup rules instead of volatile versioned paths.",
    "Store only value-free facts about credentials, keeping secret values out of writes. The current prompt snapshot stays unchanged.",
    "Merge duplicates and, when a layer is full, prune and add in one batch.",
    `Targets: ${targets}.`,
  ].join(" ");
}
