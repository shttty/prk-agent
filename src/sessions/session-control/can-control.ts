import type { ControlActor, ControlTarget } from "./control-types.ts";

export function canControl(actor: ControlActor, target: ControlTarget): boolean {
  return actor.main || target.ownerChain.includes(actor.sessionId);
}
