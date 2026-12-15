import { WireError } from "../../gateway/wire/create-error.ts";
import type { Listener } from "../terminals/terminals-types.ts";
import type { PtyContext } from "./terminal-state.ts";
import { publishEvent } from "./publish-event.ts";

export function changeControl(ctx: PtyContext, sessionId: string, name: string, take: boolean, listener?: Listener): { changed: true } {
  const entry = ctx.sessions.get(sessionId)?.get(name);
  if (!entry?.startup || entry.closing || !listener || !entry.listeners.has(listener)) {
    throw new WireError("UNAVAILABLE", "This connection is not subscribed to a controllable model terminal.", { reason: "terminal-not-controllable" });
  }
  if (take && entry.controller) throw new WireError("BUSY", "A user already controls this terminal.", { reason: "terminal-taken" });
  if (!take && entry.controller !== listener) throw new WireError("CONFLICT", "Only the controlling connection can release this terminal.", { reason: "terminal-not-controller" });
  entry.controller = take ? listener : undefined;
  publishEvent(entry, { type: "control", control: take ? "other" : "model" });
  return { changed: true };
}
