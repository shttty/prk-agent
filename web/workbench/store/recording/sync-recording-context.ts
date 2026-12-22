import type { StoreContext } from "../store-context-types.ts";
import { subscribe } from "../updates/subscribe.ts";
import type { openRecording } from "./open-recording.ts";

/** Link the browser timeline to the session and the machine sample that the page actually received. */
export function syncRecordingContext(ctx: StoreContext, recorder: ReturnType<typeof openRecording>, signal: AbortSignal) {
  let selected: string | null | undefined;
  let connection: string | undefined;
  let linked: boolean | undefined;
  let sampledAt: number | undefined;
  function update() {
    if (signal.aborted) return;
    const { selectedSessionId, session, workbenchLinked, sessions } = ctx.state;
    const changed = selected !== selectedSessionId;
    if (changed) {
      selected = selectedSessionId;
      recorder.emit("session", { sessionId: selected ?? "" });
    }
    if (changed || connection !== session.connection || linked !== workbenchLinked) {
      connection = session.connection;
      linked = workbenchLinked;
      recorder.emit("connection", { session: connection, workbench: linked });
    }
    const sample = selectedSessionId ? sessions.get(selectedSessionId)?.monitor?.machine?.sampledAt : undefined;
    if (sample !== undefined && (changed || sampledAt !== sample)) recorder.emit("monitor", { sampledAt: sample });
    sampledAt = sample;
  }
  signal.addEventListener("abort", subscribe(ctx, update), { once: true });
  update();
}
