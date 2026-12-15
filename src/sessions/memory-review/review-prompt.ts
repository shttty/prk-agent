import type { LayerSpec } from "../memory/layers/layer-types.ts";

/** Background review instructions over the layers it may write (`review = true`). */
export function reviewPrompt(layers: readonly LayerSpec[], currentMemory?: string): string {
  const writable = layers.filter((layer) => layer.review);
  const explicit = writable.filter((layer) => layer.explicitOnly).map((layer) => layer.name);
  const explicitRule = explicit.length
    ? ` Write to ${explicit.join("/")} only when the user explicitly set or changed a standing rule.`
    : "";
  const saved = currentMemory?.trim();
  return [
    "PRK background memory review",
    "Review the conversation and save only durable cross-task facts that the environment does not self-describe: unwritten conventions, reasons behind choices, verified pitfalls, and stable user preferences.",
    `Required check: scan assistant replies for commitments to change future behavior or workflow (for example "from now on", "after tonight", "every time") and workflow or rule changes confirmed by the user. Check whether each one is already saved; save each missing one to the narrowest matching layer and leave saved ones as they are.${explicitRule}`,
    "When a path matters across sessions, record how to resolve it dynamically.",
    `Route each fact to the narrowest writable layer (${writable.map((layer) => `${layer.name} = ${layer.description}`).join("; ")}). Procedures and task-class judgment belong in skills, which this review cannot edit.`,
    "Consolidate related updates into one memory tool batch and merge duplicates so each fact has a single home. If nothing earns a slot, reply 'Nothing to save.' and stop.",
    ...(saved ? ["", "Current saved memory snapshot on disk (check it before writing):", saved] : []),
  ].join("\n");
}
