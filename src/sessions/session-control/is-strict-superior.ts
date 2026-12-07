import { canControl } from "./can-control.ts";
import type { ControlActor, ControlTarget } from "./control-types.ts";

export function isStrictSuperior(actor: ControlActor, target: ControlTarget & { readonly main: boolean }): boolean {
  return canControl(actor, target) && !target.main;
}
