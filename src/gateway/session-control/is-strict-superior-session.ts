import { isStrictSuperior } from "../../sessions/session-control/is-strict-superior.ts";
import type { HostContext } from "../host/host-state.ts";
import { readSessionControl } from "./read-session-control.ts";

export function isStrictSuperiorSession(ctx: HostContext, from: string, to: string): boolean {
  const { actor, target } = readSessionControl(ctx, from, to);
  return isStrictSuperior(actor, target);
}
