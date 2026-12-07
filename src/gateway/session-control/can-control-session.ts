import { canControl } from "../../sessions/session-control/can-control.ts";
import type { HostContext } from "../host/host-state.ts";
import { readSessionControl } from "./read-session-control.ts";

export function canControlSession(ctx: HostContext, from: string, to: string): boolean {
  const { actor, target } = readSessionControl(ctx, from, to);
  return canControl(actor, target);
}
