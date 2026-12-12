import type { KernelCell, KernelContext } from "../kernel-state.ts";
import { ownsFrames } from "../cell/owns-frames.ts";
import { publish } from "./publish.ts";

export function publishProgress(ctx: KernelContext, cell: KernelCell, update?: "stream" | { text: string } | { title: string | null }): void {
  if (ctx.closed || !ctx.process || !ownsFrames(ctx, ctx.process, cell) || cell.callbacks.signal.aborted || cell === ctx.maintenance) return;
  if (cell.progressCount >= ctx.options.maxProgressUpdates) {
    // Do not mask newer output in subsequent kernel snapshots with an exhausted sample.
    cell.progress = undefined;
    return;
  }
  const limit = ctx.options.progressSuffixChars;
  // A displayed bash result is an ordinary stream, not another chunk of its UI-only progress.
  if (update === "stream") cell.progressText = "";
  else if (update && "text" in update) cell.progressText = (cell.progressText + update.text).slice(-limit);
  else if (update) cell.progressPhase = update.title?.slice(0, limit).replace(/\s+/g, " ").trim();
  const now = performance.now();
  const delay = ctx.options.progressIntervalMs - (now - cell.progressAt);
  if (cell.progressCount && delay > 0) {
    cell.progressTimer ??= setTimeout(() => {
      cell.progressTimer = undefined;
      publishProgress(ctx, cell);
    }, delay).unref();
    return;
  }
  clearTimeout(cell.progressTimer);
  cell.progressTimer = undefined;
  cell.progressAt = now;
  cell.progressCount++;
  // Other telemetry can publish the snapshot between ticks. Only expose the last flushed sample.
  const { text, tail, truncated } = cell.output;
  const suffix = cell.progressText || (truncated ? tail : text).slice(-limit);
  const phase = cell.progressPhase;
  const line = phase && suffix.trimEnd().split(/[\r\n]/).at(-1);
  const separator = " · ";
  const phaseLimit = Math.floor((limit - separator.length) / 2);
  if (phase && line && phaseLimit > 0) {
    const prefix = phase.slice(0, phaseLimit) + separator;
    cell.progress = (prefix + line.slice(prefix.length - limit)).toWellFormed();
  } else cell.progress = (phase || suffix).toWellFormed();
  if (cell.yielded) publish(ctx, {});
  else cell.onUpdate?.({ content: [{ type: "text", text: cell.progress }],
    details: { target: ctx.configuration.target, outcome: "ok", truncated: false } });
}
