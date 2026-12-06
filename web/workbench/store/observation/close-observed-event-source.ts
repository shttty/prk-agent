import { eventSourceWatchdogs } from "./event-source-watchdogs.ts";

export function closeObservedEventSource(source: EventSource | null): void {
  if (!source) return;
  eventSourceWatchdogs.get(source)?.();
  source.close();
}
