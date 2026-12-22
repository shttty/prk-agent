import { t } from "../../../i18n/assemble-i18n.ts";
import type { StoreContext } from "../store-context-types.ts";
import { setNotice } from "../notices/set-notice.ts";
import type { openRecording } from "./open-recording.ts";
import { syncRecordingContext } from "./sync-recording-context.ts";
import { observePerformance } from "./observe-performance.ts";

export function startRecordingEvents(ctx: StoreContext, recorder: ReturnType<typeof openRecording>, signal: AbortSignal) {
  let status: Record<string, boolean> = {};
  let nextId = 0;
  let source = "virtual";

  function record({ kind, ...fields }: { kind: string } & Record<string, string | number | boolean>) {
    if (!signal.aborted) recorder.emit(kind, { ...status, ...fields });
  }
  function mark() {
    if (signal.aborted) return;
    void recorder.mark().then(() => {
      if (!signal.aborted) setNotice(ctx, t("settings.recording.sent"));
    }).catch(() => {
      if (!signal.aborted) setNotice(ctx, t("settings.recording.unconfirmed"), "warning");
    });
  }
  window.addEventListener("error", event => {
    record({ kind: "error", type: event.error instanceof Error ? event.error.name : "Error" });
  }, { signal });
  window.addEventListener("unhandledrejection", event => {
    record({ kind: "rejection", type: event.reason instanceof Error ? event.reason.name : typeof event.reason });
  }, { signal });
  observePerformance(ctx.apiRoot, recorder, signal);
  syncRecordingContext(ctx, recorder, signal);
  return {
    signal, record, mark,
    nextId: () => ++nextId,
    status(follow: boolean, generation: boolean) { status = { follow, generation }; },
    command(origin: "follow" | "restore" | "resize" | "reveal", run: () => void) {
      const previous = source;
      source = origin;
      try { run(); } finally { source = previous; }
    },
    write(target: number, delta = 0) {
      if (Number.isFinite(target) && Number.isFinite(delta)) record({ kind: "write", source: delta ? "resize" : source, target: target + delta, delta });
    },
    board(frame: HTMLIFrameElement) {
      if (signal.aborted) return;
      const board = ++nextId;
      record({ kind: "board", board, source: "mount" });
      const resize = new ResizeObserver(entries => {
        for (const { contentRect: { height, width } } of entries) record({ kind: "board", board, source: "measure", height, width });
      });
      resize.observe(frame);
      const stop = () => {
        resize.disconnect();
        signal.removeEventListener("abort", stop);
        record({ kind: "board", board, source: "unmount" });
      };
      signal.addEventListener("abort", stop);
      return stop;
    },
  };
}
