import type { TerminalSessionContext } from "../terminal-session-state.ts";

export const pump = (ctx: TerminalSessionContext): void => {
      while (!ctx.released && ctx.inFlight < ctx.inFlightMax && ctx.queue.length > 0) {
        const { method, ...params } = ctx.queue.shift()!;
        ctx.inFlight++;
        const request = { sessionId: ctx.sessionId, name: ctx.name, ...params };
        ctx.client.request(method, request).then(() => undefined, (error: unknown) => { if (!ctx.released) ctx.sink.failure(error); }).finally(() => { ctx.inFlight--; pump(ctx); });
      }
    };
