import { readdirSync } from "node:fs";
import { basename, dirname } from "node:path";
import type { LayerSpec } from "../layers/layer-types.ts";

// Files matching the layer's `<dir>/<prefix>{instance}<suffix>` template; other template shapes list configured targets only.
export function retainedInstances(layer: LayerSpec): string[] {
  const name = basename(layer.path);
  if (dirname(layer.path).includes("{") || !name.includes("{instance}")) return [];
  const [prefix, suffix] = name.split("{instance}") as [string, string];
  try {
    return readdirSync(dirname(layer.path), { withFileTypes: true })
      .filter((file) => file.isFile() && file.name.startsWith(prefix) && file.name.endsWith(suffix) && file.name.length > prefix.length + suffix.length)
      .map((file) => file.name.slice(prefix.length, file.name.length - suffix.length))
      .filter((instance) => instance.trim() !== "" && instance !== "." && instance !== ".." && !/\p{Cc}/u.test(instance));
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "ENOENT") return [];
    throw error;
  }
}
