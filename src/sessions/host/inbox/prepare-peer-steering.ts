import type { BoundaryResult, TurnEndEvent } from "@earendil-works/pi-coding-agent";
import type { HostContext } from "../host-types.ts";
import { preparePeerEntry } from "./prepare-peer-entry.ts";

export function preparePeerSteering(ctx: HostContext, event: TurnEndEvent): BoundaryResult | undefined {
  if (event.outcome !== "completed" || ctx.active?.cancelled || ctx.closing || ctx.reloading) return;
  const peers = ctx.inbox.filter(({ delivery }) => delivery === "steer").map(({ message }) => message);
  if (peers.length) return { entries: [preparePeerEntry(peers)], continue: true };
}
