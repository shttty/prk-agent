import { t as translate } from "../../../i18n/assemble-i18n.ts";
import type { StoreContext } from "../store-context-types.ts";
import { patch } from "../updates/patch.ts";
import { setNotice } from "../notices/set-notice.ts";
import type { UiTelemetryEvent, UiTelemetryReason } from "../../../../src/gateway/wire/web-types.ts";
import { postJson } from "../requests/post-json.ts";
import { isRecord } from "../../payloads/is-record.ts";

type Sample = Omit<UiTelemetryEvent, "t">;
const priority = { "long-frame": 0, jump: 1, rejection: 2, error: 2, manual: 3 };

/** One page, one short lookback. Keep the trigger even on high refresh rate screens. */
export function startUiTelemetry(ctx: StoreContext) {
  const path = `${ctx.apiRoot}/ui/telemetry`;
  const lifetime = new AbortController();
  const { signal } = lifetime;
  const recent: UiTelemetryEvent[] = [];
  const cooldown = new Map<UiTelemetryReason, number>();
  let pending: { reason: UiTelemetryReason; events: UiTelemetryEvent[] } | null = null;
  let timer = 0;
  let status: Pick<UiTelemetryEvent, "follow" | "generation"> = {};
  let nextId = 0;
  let source: UiTelemetryEvent["source"] = "virtual";

  function record(sample: Sample, reason?: UiTelemetryReason) {
    if (signal.aborted) return;
    const t = performance.now();
    const event = { t, ...status, ...sample };
    recent.push(event);
    while (recent.length > 64 || (recent[0] && recent[0].t < t - 5000)) recent.shift();
    if (pending && pending.events.length < 100) pending.events.push(event);
    if (!reason) return;
    if (t < (cooldown.get(reason) ?? 0) || (pending && priority[pending.reason] >= priority[reason])) {
      if (reason === "manual") setNotice(ctx, translate("settings.telemetry.cooldown"));
      return;
    }
    pending = { reason, events: recent.slice() };
    clearTimeout(timer);
    timer = window.setTimeout(upload, 350);
  }
  function upload() {
    if (!pending) return;
    const report = pending;
    pending = null;
    cooldown.set(report.reason, performance.now() + (report.reason === "manual" ? 1000 : 15000));
    void postJson(path, report, 5000).then(reply => {
      if (ctx.disposed) return;
      const accepted = isRecord(reply) ? reply.accepted : undefined;
      if (accepted === false && !signal.aborted) {
        dispose();
        patch(ctx, { telemetry: null });
      }
      if (report.reason === "manual") {
        if (accepted === true) setNotice(ctx, translate("settings.telemetry.sent"));
        else setNotice(ctx, accepted === false ? translate("settings.telemetry.rejected") : translate("settings.telemetry.unconfirmed"), "warning");
      }
    }).catch(() => {
      console.warn(new Date().toISOString(), "Telemetry upload failed");
      if (report.reason === "manual" && !ctx.disposed) setNotice(ctx, translate("settings.telemetry.unconfirmed"), "warning");
    });
  }
  function dispose() {
    if (pending?.reason === "manual") setNotice(ctx, translate("settings.telemetry.cancelled"), "warning");
    lifetime.abort();
    observer?.disconnect();
    clearTimeout(timer);
    pending = null;
    recent.length = 0;
  }
  const mark = () => record({ kind: "manual" }, "manual");
  window.addEventListener("prk:telemetry", mark, { signal });
  window.addEventListener("error", () => record({ kind: "error" }, "error"), { signal });
  window.addEventListener("unhandledrejection", () => record({ kind: "rejection" }, "rejection"), { signal });
  const observer = globalThis.PerformanceObserver?.supportedEntryTypes.includes("long-animation-frame")
    ? new PerformanceObserver(list => {
      for (const { duration } of list.getEntries()) record({ kind: "long-frame", duration }, duration >= 150 ? "long-frame" : undefined);
    }) : null;
  observer?.observe({ type: "long-animation-frame" });
  return {
    signal, dispose, record, mark,
    nextId: () => ++nextId,
    status(follow: boolean, generation: boolean) { status = { follow: follow ? 1 : 0, generation: generation ? 1 : 0 }; },
    command(origin: UiTelemetryEvent["source"], run: () => void) {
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
