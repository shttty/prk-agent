import { WireError } from "../../gateway/wire/create-error.ts";
import type { TerminalInputSource } from "../terminals/terminals-types.ts";
import type { PtyEntry } from "./terminal-state.ts";

export function requireTerminalWrite(entry: PtyEntry, origin: TerminalInputSource): void {
  if (origin.source === "web") {
    const { subscriber } = origin;
    if (subscriber && !entry.listeners.has(subscriber)) throw new WireError("UNAVAILABLE", "Terminal connection expired. Input not sent.", { reason: "terminal-unsubscribed" });
    if (entry.startup && (!subscriber || entry.controller !== subscriber)) throw new WireError("BUSY", "Take control of the read-only terminal before entering input.", { reason: "terminal-read-only" });
    return;
  }
  if (entry.generation !== origin.generation) throw new WireError("UNAVAILABLE", "Terminal generation no longer exists.");
  if (origin.source === "model" && entry.controller) {
    throw new WireError("BUSY", "The user controls this terminal. Wait for handback before sending input, closing or restarting it.");
  }
}
