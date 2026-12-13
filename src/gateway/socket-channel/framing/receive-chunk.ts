import type { ChannelContext } from "../channel-state.ts";
import { WireError } from "../../wire/create-error.ts";

export function receiveChunk(ctx: ChannelContext, chunk: Buffer): void {
  const { receive, invalid } = ctx;
  if (ctx.failed) return;
  let start = 0;
  while (start < chunk.length) {
    const end = chunk.indexOf(10, start);
    const stop = end < 0 ? chunk.length : end;
    const part = chunk.subarray(start, stop);
    ctx.bufferedBytes += part.length;
    if (ctx.bufferedBytes > ctx.maxBytes) {
      ctx.failed = true; invalid(new WireError("TOO_LARGE", "Frame exceeds byte limit.")); return;
    }
    if (part.length) ctx.parts.push(part);
    if (end < 0) return;
    const frame = ctx.parts.length > 1 ? Buffer.concat(ctx.parts, ctx.bufferedBytes) : ctx.parts[0] ?? part;
    ctx.parts.length = 0;
    ctx.bufferedBytes = 0;
    let value: unknown;
    try { value = JSON.parse(ctx.decoder.decode(frame)); }
    catch { ctx.failed = true; invalid(new WireError("INVALID_REQUEST", "Frame must be valid UTF-8 JSON.")); return; }
    receive(value);
    if (ctx.socket.destroyed) return;
    start = end + 1;
  }
}
