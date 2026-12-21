import { RequestError } from "../requests/request-error.ts";
import { t } from "../../../i18n/assemble-i18n.ts";
import { setNotice } from "../notices/set-notice.ts";
import type { StoreContext } from "../store-context-types.ts";
import { patch } from "../updates/patch.ts";
import { startUiTelemetry } from "./start-ui-telemetry.ts";

export async function applyTelemetry(ctx: StoreContext, enabled: boolean) {
  const current = ctx.state.recording;
  if (ctx.disposed || enabled === (current instanceof AbortController)) return;
  if (current instanceof AbortController) {
    current.abort();
    patch(ctx, { recording: null, telemetry: null });
    return;
  }
  const recording = new AbortController();
  const { signal } = recording;
  function fail(error: unknown) {
    if (signal.aborted) return;
    console.error(new Date().toISOString(), "Page recording failed", error);
    recording.abort();
    const message = error instanceof RequestError && error.status === 413
      ? t("settings.telemetry.tooLarge") : t("settings.telemetry.failed");
    patch(ctx, { recording: message, telemetry: null });
    setNotice(ctx, message, "warning");
  }
  window.addEventListener("pagehide", () => void applyTelemetry(ctx, false), { signal });
  patch(ctx, { recording });
  try {
    const { openRecording } = await import("./open-recording.ts");
    if (signal.aborted) return;
    const recorder = openRecording(ctx.apiRoot, signal, fail);
    if (signal.aborted) return;
    const telemetry = startUiTelemetry(ctx, recorder, signal);
    if (!signal.aborted) patch(ctx, { telemetry });
  } catch (error) { fail(error); }
}
