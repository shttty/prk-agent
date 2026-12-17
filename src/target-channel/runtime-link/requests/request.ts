import type { AssetProgress } from "../../lease/lease-types.ts";
import { errorOf } from "../../connection-error/normalize-error.ts";
import type { Reply, RuntimeLinkContext } from "../link-state.ts";
import { exit } from "../connection/end-link.ts";

const stages = ["start", "verify", "scan", "extract", "publish"];

export function request(ctx: RuntimeLinkContext, mod: string, op: string, args: Record<string, unknown> = {}, signal?: AbortSignal, timeoutMs = ctx.timeoutMs, onProgress?: (progress: AssetProgress) => void): Promise<Reply> {
  if (signal?.aborted) return Promise.reject(errorOf(signal.reason));
  if (ctx.exited !== undefined) return Promise.reject(Object.assign(new Error(ctx.exited), { code: "unknown" }));
  if (ctx.stage !== "run") return Promise.reject(new Error("Target channel is not ready."));
  const id = ++ctx.nextId;
  let frame: string;
  try {
    frame = `${JSON.stringify({ ...args, id, mod, op })}\n`;
    ctx.window.reserve(id, Buffer.byteLength(frame));
  } catch (error) { return Promise.reject(error); }
  if (signal?.aborted) {
    ctx.window.confirm(id); // No bytes were submitted; this is not a target consumption acknowledgment.
    return Promise.reject(errorOf(signal.reason));
  }
  const asset = mod === "remoteExtensions" && ["assetCheck", "assetBegin", "assetFinish"].includes(op)
    && typeof args.sha256 === "string" ? args.sha256.toLowerCase() : undefined;
  const started = performance.now();
  let stage = "queued";
  let completed = 0;
  const describe = () => `target=${ctx.target || "local"} ${mod}.${op} id=${id} sha256=${asset} stage=${stage} completed=${completed}`;
  const result = Promise.withResolvers<Reply>();
  const settle = (error?: Error, reply?: Reply): void => {
    if (!ctx.replies.delete(id)) return;
    clearTimeout(timer);
    signal?.removeEventListener("abort", abort);
    if (error) result.reject(error); else result.resolve(reply!);
  };
  const abort = (): void => settle(errorOf(signal!.reason));
  const timer = setTimeout(() => {
    const message = asset
      ? `Target channel idle timeout; outcome unknown. ${describe()} elapsedMs=${Math.round(performance.now() - started)}`
      : `Target channel ${mod}.${op} request timed out.`;
    settle(Object.assign(new Error(message), { code: "unknown" }));
    if (asset) {
      observeLateReply(ctx, id, started, describe());
      ctx.log(message);
    }
  }, timeoutMs);
  ctx.replies.set(id, {
    reject(error) {
      if (asset && ctx.exited !== undefined) ctx.log(`Disconnected ${describe()} elapsedMs=${Math.round(performance.now() - started)}: ${error.message}`);
      settle(error);
    },
    resolve: (reply) => settle(undefined, reply),
    progress: asset ? (event) => {
      const { stage: next, completed: count } = event;
      if (event.sha256 !== asset || typeof next !== "string" || !stages.includes(next)
        || typeof count !== "number" || !Number.isSafeInteger(count) || (next === "start" ? count !== 0 : next === "publish" ? count !== 1 : count < 1)) return;
      if (next === stage ? count <= completed : stages.indexOf(next) < stages.indexOf(stage)) return;
      stage = next;
      completed = count;
      timer.refresh();
      try { onProgress?.({ sha256: asset, stage, completed }); }
      catch { ctx.log(`Target progress listener failed: ${describe()}`); }
    } : undefined,
  });
  signal?.addEventListener("abort", abort, { once: true });
  try { ctx.transport.write(frame); }
  catch (error) { exit(ctx, errorOf(error).message); }
  return result.promise;
}

// The target still owns the window slot. Retain diagnostics only until reply or link exit.
function observeLateReply(ctx: RuntimeLinkContext, id: number, started: number, description: string): void {
  const finish = (outcome: string) => {
    ctx.replies.delete(id);
    ctx.log(`${description} elapsedMs=${Math.round(performance.now() - started)} ${outcome}`);
  };
  ctx.replies.set(id, {
    resolve: (reply) => finish(typeof reply.cached === "boolean" ? `late success cached=${reply.cached}` : "late success"),
    reject: (error) => finish(`${ctx.exited === undefined ? "late failure" : "disconnected after timeout"}: ${error.message}`),
  });
}
