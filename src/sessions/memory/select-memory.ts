import type { Static } from "typebox";
import { WireError } from "../../gateway/wire/create-error.ts";
import type { MAIN_MEMORY_SCHEMA } from "./memory-schema.ts";
import type { MemoryContext, MemoryStore } from "./memory-types.ts";
import { scopeOf } from "./layers/scope-of.ts";
import { retainedInstances } from "./documents/retained-instances.ts";
import { document } from "./documents/document.ts";

/** Called only with Gateway-authorized main access. Directory enumeration never opens layer contents. */
export function selectMemory(store: MemoryStore, context: MemoryContext, request: Static<typeof MAIN_MEMORY_SCHEMA>,
  instances: readonly { id: string; label: string }[]) {
  const { query, layer, project, instance, operations } = request;
  const { layers } = store.settings();
  const machines = new Map(instances.map(({ id, label }) => [id, label]));
  if (instance !== undefined || query === "directory") {
    for (const item of layers) if (scopeOf(item) === "instance") {
      for (const id of retainedInstances(item)) if (!machines.has(id)) machines.set(id, id);
    }
  }
  if (query === "directory" && [instance, project, operations, layer].every((value) => value === undefined)) {
    return { response: {
      projects: store.listProjects().map(({ id, name }) => ({ id, name })),
      instances: Array.from(machines, ([id, name]) => ({ id, name })),
      layers: layers.flatMap((item) => {
        const scope = scopeOf(item);
        return scope === "none" ? [] : [{ name: item.name, scope }];
      }),
    } };
  }
  if ((instance === undefined) === (project === undefined)) throw new WireError("INVALID_REQUEST", "Select one project or instance ID.");
  if (project !== undefined ? !store.listProjects().some(({ id }) => id === project) : !machines.has(instance!)) {
    throw new WireError("INVALID_REQUEST", "Unknown memory scope ID.");
  }
  const scope: MemoryContext = project !== undefined ? { ...context, project, selected: "project" } : { ...context, instance: instance!, selected: "instance" };
  if (query === "read" && !operations) {
    const spec = layers.find((item) => item.name === layer);
    if (spec && scopeOf(spec) === scope.selected) return { response: document(spec, scope) };
  }
  if (!query && !layer && operations) return { scope };
  throw new WireError("INVALID_REQUEST", "Use query=read with a layer matching the selected scope, or operations for a write.");
}
