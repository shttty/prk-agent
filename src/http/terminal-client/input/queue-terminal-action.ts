import type { TerminalAction, TerminalSessionContext } from "../terminal-session-state.ts";
import { pump } from "./pump.ts";
import { WireError } from "../../../gateway/wire/create-error.ts";

export function queueTerminalAction(ctx: TerminalSessionContext, action: TerminalAction): void {
  if (ctx.released) return;
  if (ctx.queue.length >= ctx.owner.gateway.pendingMax) {
    ctx.sink.failure(new WireError("BUSY", "Terminal input queue is full. Action not sent.", { reason: "terminal-queue-full" }));
    return;
  }
  ctx.queue.push(action);
  pump(ctx);
}
