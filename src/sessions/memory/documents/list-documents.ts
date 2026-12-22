import type { MemoryDocument, MemoryLayerInfo, MemoryListing, MemoryStoreContext } from "../memory-types.ts";
import { scopeOf } from "../layers/scope-of.ts";
import { retainedInstances } from "./retained-instances.ts";
import { readStoreSettings } from "../layers/read-store-settings.ts";
import { document } from "./document.ts";
import { readProjectRecords } from "../projects/read-project-records.ts";

/**
 * Every layer's documents for the settings page: unscoped layers once, instance layers per configured target plus
 * retained files (deleted = no longer configured), project layers per registered project.
 */
export function list(ctx: MemoryStoreContext, instances: readonly string[]): MemoryListing {
  let settings;
  try { settings = readStoreSettings(ctx); }
  catch (error) { return { enabled: false, error: error instanceof Error ? error.message : String(error), layers: [], memories: [] }; }
  const projects = readProjectRecords(settings.projectsDirectory);
  const memories: MemoryDocument[] = [];
  for (const layer of settings.layers) {
    const scope = scopeOf(layer);
    if (scope === "none") memories.push(document(layer, { instance: "" }));
    else if (scope === "instance") {
      const configured = new Set(instances);
      for (const instance of [...new Set([...instances, ...retainedInstances(layer)])].sort()) {
        memories.push(document(layer, { instance }, configured.has(instance) ? {} : { deleted: true }));
      }
    } else for (const project of projects) memories.push(document(layer, { instance: "", project: project.id }, { projectName: project.name }));
  }
  const layers: MemoryLayerInfo[] = settings.layers.map((layer) => ({
    name: layer.name, description: layer.description, capacityCharacters: layer.capacityCharacters,
    soft: layer.soft, explicitOnly: layer.explicitOnly, review: layer.review, scope: scopeOf(layer),
  }));
  return { enabled: ctx.enabled, layers, memories };
}
