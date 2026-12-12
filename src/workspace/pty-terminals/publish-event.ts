import type { TerminalEvent } from "../terminals/terminals-types.ts";
import type { PtyEntry } from "./terminal-state.ts";

export function publishEvent(entry: PtyEntry, event: TerminalEvent): void {
  for (const listener of [...entry.listeners]) {
    try { listener(event.type === "control" && listener === entry.controller ? { type: "control", control: "mine" } : event); }
    catch { entry.listeners.delete(listener); }
  }
  if (entry.controller && !entry.listeners.has(entry.controller)) {
    entry.controller = undefined;
    publishEvent(entry, { type: "control", control: "model" });
  }
}
