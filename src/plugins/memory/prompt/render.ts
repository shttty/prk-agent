import type { LayerSpec } from "../../../sessions/memory/layers/layer-types.ts";

/** The `<memory>` policy: how to route writes across the configured layers. */
export function renderMemory(callable: readonly string[], layers: readonly LayerSpec[] | undefined): string {
  if (!callable.includes("memory") || !layers) return "";
  const explicit = layers.filter((layer) => layer.explicitOnly).map((layer) => layer.name);
  return [
    ...(explicit.length ? [`${explicit.join("/")}: standing rules, boundaries, permissions and working preferences. Write only on explicit user instruction to set or change a rule.`] : []),
    `${layers.filter((layer) => !layer.explicitOnly).map((layer) => layer.name).join("/")}: choose the narrowest layer for durable facts. Machine facts go to instance; project facts go to project.`,
    "Before committing in your reply to a future behavior or workflow change, save it to the matching layer with memory in the same turn; if it cannot be saved, do not make the commitment.",
  ].join("\n");
}
