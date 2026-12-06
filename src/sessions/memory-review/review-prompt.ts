import type { LayerSpec } from "../memory/layers/layer-types.ts";

/** Background review instructions over the layers it may write (`review = true`). */
export function reviewPrompt(layers: readonly LayerSpec[]): string {
  const writable = layers.filter((layer) => layer.review);
  return `PRK background memory review
Review the conversation and save only durable cross-task facts that the environment does not self-describe: unwritten conventions, reasons behind choices, verified pitfalls, and stable user preferences.
Keep volatile versioned paths, single-command lookups, active task progress, and one-off results out of memory; when a path matters across sessions, record how to resolve it dynamically.
Route each fact to the narrowest writable layer (${writable.map((layer) => `${layer.name} = ${layer.description}`).join("; ")}). Procedures and task-class judgment belong in skills, which this review cannot edit.
Consolidate related updates into one memory tool batch and merge duplicates so each fact has a single home. If nothing earns a slot, reply 'Nothing to save.' and stop.`;
}
