import type { StoreContext } from "../store-context-types.ts";
import { stopRecording } from "./stop-recording.ts";
import { applyRecording, recordingKey } from "./apply-recording.ts";

export function watchRecording(ctx: StoreContext) {
  function changed(event: StorageEvent) {
    if (event.key === recordingKey || event.key === null) void applyRecording(ctx);
  }
  function show() {
    window.addEventListener("storage", changed);
    void applyRecording(ctx);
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
