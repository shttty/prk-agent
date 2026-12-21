import type { openRecording } from "./open-recording.ts";

export function observePerformance(apiRoot: string, recorder: ReturnType<typeof openRecording>, signal: AbortSignal) {
  if (!globalThis.PerformanceObserver) return;
  const uploads = new URL(`${apiRoot}/ui/replays`, location.href).href;
  const observer = new PerformanceObserver(list => {
    for (const entry of list.getEntries()) {
      if (signal.aborted) return;
      const { entryType, startTime, duration } = entry;
      const fields: Record<string, number | boolean> = { duration };
      if (entryType === "resource") {
        // Recording its own upload would keep an idle recording alive forever.
        if (entry.name === uploads) continue;
        if (entry instanceof PerformanceResourceTiming) fields.transferSize = entry.transferSize;
      } else if (entryType === "event" && entry instanceof PerformanceEventTiming) {
        fields.inputDelay = entry.processingStart - startTime;
        fields.processing = entry.processingEnd - entry.processingStart;
        if ("interactionId" in entry && typeof entry.interactionId === "number") fields.interactionId = entry.interactionId;
      } else if (entryType === "layout-shift") {
        if ("value" in entry && typeof entry.value === "number") fields.value = entry.value;
        if ("hadRecentInput" in entry && typeof entry.hadRecentInput === "boolean") fields.hadRecentInput = entry.hadRecentInput;
      } else if ("blockingDuration" in entry && typeof entry.blockingDuration === "number") {
        fields.blockingDuration = entry.blockingDuration;
      }
      recorder.emit(entryType, fields, Math.round(performance.timeOrigin + startTime));
    }
  });
  signal.addEventListener("abort", () => observer.disconnect(), { once: true });
  for (const type of ["longtask", "long-animation-frame", "layout-shift", "event", "resource"]) {
    if (!PerformanceObserver.supportedEntryTypes.includes(type)) continue;
    const options = type === "event" ? { type, durationThreshold: 16 } : { type };
    observer.observe(options);
  }
}
