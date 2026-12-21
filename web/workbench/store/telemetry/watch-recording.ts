import type { StoreContext } from "../store-context-types.ts";
import { stopRecording } from "./stop-recording.ts";
import { applyTelemetry, recordingKey } from "./apply-telemetry.ts";

export function watchRecording(ctx: StoreContext) {
  function changed(event: StorageEvent) {
    if (event.key === recordingKey || event.key === null) void applyTelemetry(ctx);
  }
  function show() {
    window.addEventListener("storage", changed);
    void applyTelemetry(ctx);
  }
  function hide() {
    window.removeEventListener("storage", changed);
    stopRecording(ctx);
    window.addEventListener("pageshow", show, { once: true });
  }
  window.addEventListener("pagehide", hide);
  show();
  return () => {
    window.removeEventListener("pageshow", show);
    window.removeEventListener("pagehide", hide);
    window.removeEventListener("storage", changed);
    stopRecording(ctx);
  };
}
