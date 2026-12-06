import { eventSourceWatchdogs } from "./event-source-watchdogs.ts";

const SILENCE_MS = 35_000;

/** EventSource auto-retries reported errors, but cannot detect a stream that simply stops delivering frames. */
export function watchEventSource(source: EventSource, events: readonly string[], onSilence: () => void, silenceMs = SILENCE_MS): void {
  const page = globalThis.document;
  if (!page) return;
  const listener = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const stop = () => {
    clearTimeout(timer);
    listener.abort();
    eventSourceWatchdogs.delete(source);
  };
  const activity = () => {
    if (listener.signal.aborted) return;
    clearTimeout(timer);
    if (page.visibilityState === "visible") {
      timer = setTimeout(() => {
        if (source.readyState === EventSource.CLOSED) {
          stop();
        } else if (!listener.signal.aborted && page.visibilityState === "visible") {
          stop();
          onSilence();
        }
      }, silenceMs);
    }
  };
  const options = { signal: listener.signal };
  for (const event of ["open", "keepalive", ...events]) source.addEventListener(event, activity, options);
  source.addEventListener("error", () => { if (source.readyState === EventSource.CLOSED) stop(); }, options);
  page.addEventListener("visibilitychange", activity, options);
  eventSourceWatchdogs.set(source, stop);
  activity();
}
