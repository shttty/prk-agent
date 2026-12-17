import type { ClientContext } from "../client-state.ts";
import { WireError } from "../../wire/create-error.ts";
import { encodeRequest } from "../../wire/encode-request.ts";
import type { Method } from "../../wire/wire-types.ts";
import { writeFrame } from "../../socket-channel/write-frame.ts";

export function sendRequest(ctx: ClientContext, lose: () => void, method: Method, params: Record<string, unknown>, requestTimeoutMs: number): Promise<unknown> {
  const { socket, gateway, limits, pending } = ctx;
  if (ctx.lost) return Promise.reject(new WireError("CLIENT_ERROR","Gateway is disconnected; reconnect explicitly. No request was sent."));
  if (pending.size >= gateway.pendingMax) return Promise.reject(new WireError("CLIENT_ERROR","Too many pending client requests; no request was sent."));
  if (!Number.isSafeInteger(requestTimeoutMs) || requestTimeoutMs <= 0 || requestTimeoutMs > 2_147_483_647) return Promise.reject(new WireError("CLIENT_ERROR", "Invalid request timeout; no request was sent."));
  const id = ++ctx.counter;
  const frame = encodeRequest({ v: 1, id, method, params }, limits);
  const creation = method === "createSession" && params.main !== true && typeof params.target === "string"
    ? { target: params.target, started: performance.now() } : undefined;
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      // Keep the slot until the server replies; only that first late frame is valid.
      const entry = pending.get(id)!;
      entry.timedOutAt = performance.now();
      const message = entry.creation?.last
        ? `${method} timed out after ${requestTimeoutMs} ms without progress; request outcome unknown.`
        : `${method} timed out after ${requestTimeoutMs} ms; request outcome unknown.`;
      const context = entry.creation;
      const details = context ? ` ${JSON.stringify({ target: context.target, elapsedMs: Math.round(entry.timedOutAt - context.started), last: context.last })}` : "";
      console.error(`[${new Date().toISOString()}] Gateway request ${id}: ${message}${details}`);
      reject(new WireError("CLIENT_ERROR", message));
    }, requestTimeoutMs);
    pending.set(id, { method, resolve, reject, timer, creation });
    if (!writeFrame(socket, frame, limits.inputBytes, limits.outputBytes)) lose();
  });
}
