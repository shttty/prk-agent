import { WireError } from "../../gateway/wire/create-error.ts";
import type { Listener } from "../terminals/terminals-types.ts";
import type { PtyContext } from "./terminal-state.ts";
import { publishEvent } from "./publish-event.ts";

export function changeControl(ctx: PtyContext, sessionId: string, name: string, take: boolean, listener?: Listener): { changed: true } {
  const entry = ctx.sessions.get(sessionId)?.get(name);
  if (!entry?.startup || entry.closing || !listener || !entry.listeners.has(listener)) {
    throw new WireError("UNAVAILABLE", "当前连接未订阅可接管的模型终端。");
  }
  if (take && entry.controller) throw new WireError("BUSY", "终端已由用户接管。");
  if (!take && entry.controller !== listener) throw new WireError("CONFLICT", "只能交还本连接接管的终端。");
  entry.controller = take ? listener : undefined;
  publishEvent(entry, { type: "control", control: take ? "other" : "model" });
  return { changed: true };
}
