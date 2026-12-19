import type { LayerSpec } from "../../../sessions/memory/layers/layer-types.ts";
import { scopeOf } from "../../../sessions/memory/layers/scope-of.ts";
import { CAPACITY_GUIDANCE } from "../tool-metadata.ts";

export function renderMemory(callable: readonly string[], layers: readonly LayerSpec[] | undefined, project?: string, main = false): string {
  if (!callable.includes("memory") || !layers) return "";
  return [
    ...layers.map((layer) => {
      const scope = scopeOf(layer);
      const binding = scope === "none" ? "global" : scope === "project" && !project && !main ? "project, unbound" : scope;
      return `${layer.name} (${binding}${layer.explicitOnly ? ", explicit user instruction required" : ""}): ${layer.description}`;
    }),
    "Choose the narrowest matching home by where the fact applies. Keep project and machine facts scoped. Leave unrelated entries intact. Resolve factual uncertainty with the user before writing.",
    CAPACITY_GUIDANCE,
    main ? "Use the memory directory and read the relevant layer by ID before deciding on a scoped change." : "Use only session bindings. Ask the user to resolve missing bindings before writing.",
    "Before committing in your reply to a future behavior or workflow change, save it to the matching layer with memory in the same turn; commit only to what you saved.",
  ].join("\n");
}
