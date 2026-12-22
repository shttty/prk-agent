import type { LayerSpec } from "../../sessions/memory/layers/layer-types.ts";

export const MEMORY_TOOL_NAME = "memory";
export const CAPACITY_GUIDANCE = "Handle capacity autonomously: preserve facts and scope by compressing in place or offloading to an available memory store. For offloading, wait for a successful submission receipt before removing or rewriting the original.";

/** Tool description for the configured layers; `undefined` layers means the configuration could not be read. */
export function describeMemoryTool(layers: readonly LayerSpec[] | undefined, main = false): string {
  if (!layers) return "Save durable cross-task facts for future sessions. Memory is unavailable: localmemory.toml is invalid.";
  const targets = layers.map((layer) => `${layer.name}${layer.soft ? "(soft)" : ""}`).join(", ");
  return [
    "Save durable cross-task facts the environment does not self-describe (unwritten conventions, rationale, pitfalls, stable preferences); for versioned paths, record the lookup rule.",
    "Store only value-free facts about credentials, keeping secret values out of writes. The current prompt snapshot stays unchanged.",
    "For each operation report scope, existing, value and best home based on the fact. Add durable new facts (none), replace changed facts (same_fact_update). Retire discardable obsolete, duplicate or explicit_forget entries with home=:discard. For add/replace, home must match target. Resolve conflicts with the user before resubmitting.",
    CAPACITY_GUIDANCE,
    "For capacity use existing=space_only and value=durable. Use replace with home=target, or remove with home set to the destination store or the same layer.",
    ...(main ? ["Main: query=directory lists IDs and layers. Select one project or instance ID with query=read and layer, or with operations to write only that scope. Omit selectors for session-bound writes."] : []),
    `Targets: ${targets}.`,
  ].join(" ");
}
