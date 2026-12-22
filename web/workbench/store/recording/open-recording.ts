import { EventType, type eventWithTime } from "@rrweb/types";
import { record } from "@rrweb/record";
import { uploadReplayBatch, type ReplayChain } from "./upload-replay-batch.ts";

// Block containers as well as controls: login links, codes and pending config diffs render as ordinary DOM.
const blockSelector = [
  "#provider-source-form", "#provider-login-dialog", "#provider-login-prompt", "[data-login-event]",
  ".config-body", ".config-input", "#config-pending", "#target-ssh-command", "#target-python-index-url",
  ".mantine-PasswordInput-root", "input[type=password]", "input[autocomplete$=password]", "#token-input",
  'input[name*="token" i]', 'input[name*="secret" i]', 'input[name*="key" i]', 'input[name="endpoint"]',
  'input[id*="token" i]', 'input[id*="secret" i]', 'input[id*="api-key" i]', 'input[name*="password" i]',
].join(",");

export function openRecording(apiRoot: string, signal: AbortSignal, onFailure: (error: unknown) => void) {
  signal.throwIfAborted();
  const lifetime = new AbortController();
  let chain: ReplayChain = { id: "", seq: 0 };
  // Batches handed to the queue for the current chain. Counted here because uploads assign seq later.
  let flushed = 0;
  let events: eventWithTime[] = [];
  let tail = Promise.resolve();
  let pending = 0;

  function close() {
    signal.removeEventListener("abort", close);
    lifetime.abort();
    events = [];
  }

  function fail(error: unknown) {
    if (lifetime.signal.aborted) return;
    close();
    onFailure(error);
  }

  function flush() {
    if (!events.length || lifetime.signal.aborted) return tail;
    const target = chain;
    const batch = events;
    events = [];
    flushed++;
    tail = ++pending > 6
      ? Promise.reject(new Error("Replay upload backlog exceeded"))
      : tail.then(() => uploadReplayBatch(apiRoot, target, batch, lifetime.signal));
    void tail.then(() => { pending--; }, fail);
    return tail;
  }

  function collect(event: eventWithTime) {
    if (lifetime.signal.aborted) return;
    // rrweb emits Meta and FullSnapshot synchronously for both the initial snapshot and every checkout.
    if (event.type === EventType.Meta) {
      void flush();
      chain = { id: crypto.randomUUID(), seq: 0 };
      flushed = 0;
      events.push({ ...event, data: { ...event.data, href: location.origin + location.pathname } });
      queueMicrotask(() => { if (flushed === 0) fail(new Error("Incomplete replay checkout")); });
      return;
    }
    events.push(event);
    if (event.type === EventType.FullSnapshot || events.length >= 4096) void flush();
  }

  const stop = record({ emit: collect, checkoutEveryNms: 60_000, blockSelector, errorHandler: fail });
  if (!stop || flushed === 0 || lifetime.signal.aborted) {
    close();
    stop?.();
    throw new Error("Replay snapshot unavailable");
  }
  signal.addEventListener("abort", close, { once: true });
  const timer = window.setInterval(() => { void flush(); }, 2000);
  lifetime.signal.addEventListener("abort", () => {
    clearInterval(timer);
    stop();
  }, { once: true });
  return {
    async mark() {
      lifetime.signal.throwIfAborted();
      record.addCustomEvent("prk", { kind: "mark" });
      await flush();
    },
    emit(kind: string, fields?: Record<string, number | string | boolean>, at?: number) {
      if (lifetime.signal.aborted) return;
      // PerformanceObserver delivers entries after the fact; addCustomEvent stamps them at delivery.
      collect({ type: EventType.Custom, timestamp: Math.round(at ?? Date.now()), data: { tag: "prk", payload: { ...fields, kind } } });
    },
  };
}
