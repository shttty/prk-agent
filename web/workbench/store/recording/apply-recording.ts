import { RequestError } from "../requests/request-error.ts";
import { t } from "../../../i18n/assemble-i18n.ts";
import { stopRecording } from "./stop-recording.ts";
import type { StoreContext } from "../store-context-types.ts";
import { patch } from "../updates/patch.ts";
import { startRecordingEvents } from "./start-recording-events.ts";

export const recordingKey = "prk-page-recording";

// Only the switch writes. A page restore or a storage event reads the latest choice.
export async function applyRecording(ctx: StoreContext, enabled?: boolean) {
  if (ctx.disposed) return;
  if (enabled === false) stopRecording(ctx);
  if (enabled !== undefined) {
    try {
      if (enabled) window.localStorage.setItem(recordingKey, "1");
      else window.localStorage.removeItem(recordingKey);
    } catch (error) {
      console.warn(new Date().toISOString(), "Cannot save recording preference", error);
      stopRecording(ctx, { enabled: !enabled, error: enabled ? t("settings.recording.enableFailed") : t("settings.recording.disableFailed") });
      return;
    }
    if (!enabled) return;
  } else if (!shouldRecord(ctx)) return;

  // A failed attempt stays stopped until the user toggles the switch or the page is restored.
  const current = ctx.state.recording;
  if (current instanceof AbortController || (current?.enabled && enabled === undefined)) return;
  const recording = new AbortController();
  const { signal } = recording;
  function fail(error: unknown) {
    if (signal.aborted) return;
    console.error(new Date().toISOString(), "Page recording failed", error);
    const message = error instanceof RequestError && error.status === 413
      ? t("settings.recording.tooLarge") : t("settings.recording.failed");
    stopRecording(ctx, { enabled: true, error: message });
  }
  patch(ctx, { recording });
  try {
    const { openRecording } = await import("./open-recording.ts");
    if (signal.aborted) return;
    // Another tab may have disabled recording while the chunk was in flight.
    if (!shouldRecord(ctx)) return;
    const recorder = openRecording(ctx.apiRoot, signal, fail);
    if (signal.aborted) return;
    const recordingEvents = startRecordingEvents(ctx, recorder, signal);
    if (!signal.aborted) patch(ctx, { recordingEvents });
  } catch (error) { fail(error); }
}

function shouldRecord(ctx: StoreContext) {
  try {
    if (window.localStorage.getItem(recordingKey) === "1") return true;
  } catch (error) {
    console.warn(new Date().toISOString(), "Cannot read recording preference", error);
    const { recording } = ctx.state;
    const enabled = recording instanceof AbortController || !!recording?.enabled;
    stopRecording(ctx, { enabled, error: t("settings.recording.readFailed") });
    return false;
  }
  stopRecording(ctx);
  return false;
}
