import type { ListenerContext } from "../listener-state.ts";
import { closeListener } from "./close-listener.ts";
import { isIP } from "node:net";

const PORT_INCREMENT_MAX = 50;

export async function openListener(ctx: ListenerContext): Promise<void> {
  try {
    await bindWithPortRetry(ctx);
  } catch (error: unknown) {
    ctx.stopping = true;
    for (const response of ctx.responses) response.destroy();
    throw error;
  }

  const address = ctx.server.address();
  if (!address || typeof address === "string") {
    await closeListener(ctx);
    throw new Error("Web listener address was unavailable.");
  }
  ctx.boundPort = address.port;
  const hostForUrl = isIP(ctx.host) === 6 ? `[${ctx.host}]` : ctx.host;
  ctx.origin = new URL(`http://${hostForUrl}:${address.port}`).origin;
  ctx.authority = new URL(ctx.origin).host;
  ctx.server.on("error", () => { void closeListener(ctx).catch(() => { }); });
}

async function bindWithPortRetry(ctx: ListenerContext): Promise<void> {
  if (ctx.port === 0 || ctx.strictPort) {
    await listenOnce(ctx, ctx.port);
    return;
  }
  const maxPort = Math.min(65_535, ctx.port + PORT_INCREMENT_MAX);
  for (let candidate = ctx.port; candidate <= maxPort; candidate++) {
    try {
      await listenOnce(ctx, candidate);
      return;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EADDRINUSE") throw error;
      if (candidate === maxPort) {
        const exhausted = new Error(`No available web port in range ${ctx.port}..${maxPort} on ${ctx.host}.`, { cause: error });
        (exhausted as NodeJS.ErrnoException).code = "EADDRINUSE";
        throw exhausted;
      }
    }
  }
}

function listenOnce(ctx: ListenerContext, port: number): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    const onError = (error: Error) => {
      ctx.server.off("listening", onListening);
      reject(error);
    };
    const onListening = () => {
      ctx.server.off("error", onError);
      resolve();
    };
    ctx.server.once("error", onError);
    ctx.server.once("listening", onListening);
    ctx.server.listen(port, ctx.host);
  });
}
