import type { LayerSpec } from "./layer-types.ts";

export function scopeOf(layer: LayerSpec) {
  return layer.path.includes("{project}") ? "project" : layer.path.includes("{instance}") ? "instance" : "none";
}
