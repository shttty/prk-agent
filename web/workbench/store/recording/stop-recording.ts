import type { StoreContext } from "../store-context-types.ts";
import type { RecordingFailure } from "../store-types.ts";
import { patch } from "../updates/patch.ts";
import { setNotice } from "../notices/set-notice.ts";

export function stopRecording(ctx: StoreContext, failure: RecordingFailure | null = null) {
  const { recording } = ctx.state;
  if (recording instanceof AbortController) recording.abort();
  if (recording || failure) patch(ctx, { recording: failure, recordingEvents: null });
  if (failure) setNotice(ctx, failure.error, "warning");
}
