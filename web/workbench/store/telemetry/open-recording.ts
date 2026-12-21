import { EventType, type eventWithTime } from "@rrweb/types";
import { record } from "@rrweb/record";
import { isRecord } from "../../payloads/is-record.ts";
import { readJsonResponse } from "../requests/read-json-response.ts";
import { reloadOnUnauthorized } from "../requests/reload-on-unauthorized.ts";
import { RequestError } from "../requests/request-error.ts";

const pageId = crypto.randomUUID();
const entry = document.querySelector<HTMLScriptElement>('script[type="module"][src*="/assets/"]');
const version = entry && new URL(entry.src).pathname.split("/").pop()?.slice(0, 96) || "dev";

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
  let chainId = "";
  let seq = 0;
  let events: eventWithTime[] = [];
  let marks: number[] = [];
  let tail = Promise.resolve();
  let pending = 0;

  function close() {
    signal.removeEventListener("abort", close);
    lifetime.abort();
    events = [];
    marks = [];
  }

  function fail(error: unknown) {
    if (lifetime.signal.aborted) return;
    close();
    onFailure(error);
  }

  function flush() {
    if (!events.length || lifetime.signal.aborted) return tail;
    const batch = { chainId, seq: seq++, events, marks };
    events = [];
    marks = [];
    tail = ++pending > 6
      ? Promise.reject(new Error("Replay upload backlog exceeded"))
      : tail.then(() => sendBatch(apiRoot, batch, lifetime.signal));
    void tail.then(() => { pending--; }, fail);
    return tail;
  }

  function collect(event: eventWithTime) {
    if (lifetime.signal.aborted) return;
    // rrweb emits Meta and FullSnapshot synchronously for both the initial snapshot and every checkout.
    if (event.type === EventType.Meta) {
      void flush();
      chainId = crypto.randomUUID();
      seq = 0;
      events.push({ ...event, data: { ...event.data, href: location.origin + location.pathname } });
      queueMicrotask(() => { if (seq === 0) fail(new Error("Incomplete replay checkout")); });
      return;
    }
    events.push(event);
    if (event.type === EventType.Custom && event.data.tag === "prk" && isRecord(event.data.payload) && event.data.payload.kind === "mark") {
      marks.push(event.timestamp);
    }
    if (event.type === EventType.FullSnapshot || events.length >= 4096) void flush();
  }

  const stop = record({ emit: collect, checkoutEveryNms: 60_000, blockSelector, errorHandler: fail });
  if (!stop || seq === 0 || lifetime.signal.aborted) {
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

type ReplayBatch = { chainId: string; seq: number; events: eventWithTime[]; marks: number[] };

async function sendBatch(apiRoot: string, { chainId, seq, events, marks }: ReplayBatch, signal: AbortSignal) {
  signal.throwIfAborted();
  let start = Infinity;
  let end = -Infinity;
  for (const { timestamp } of events) {
    start = Math.min(start, timestamp);
    end = Math.max(end, timestamp);
  }
  const stream = new Blob([JSON.stringify(events)]).stream().pipeThrough(new CompressionStream("gzip"), { signal });
  const bytes = new Uint8Array(await new Response(stream).arrayBuffer());
  signal.throwIfAborted();
  let binary = "";
  for (let i = 0; i < bytes.length; i += 32768) binary += String.fromCharCode(...bytes.subarray(i, i + 32768));
  const body = new Blob([JSON.stringify({ pageId, chainId, seq, start, end, version, marks, payload: btoa(binary) })], { type: "application/json" });
  if (body.size > 1024 * 1024) throw new RequestError("Replay batch exceeds 1 MiB", 413);
  const response = await fetch(`${apiRoot}/ui/replays`, {
    method: "POST", body, signal: AbortSignal.any([signal, AbortSignal.timeout(15_000)]),
  });
  const text = await response.text();
  signal.throwIfAborted();
  if (response.status === 401) reloadOnUnauthorized();
  const reply = readJsonResponse(text, response.status);
  if (!isRecord(reply) || reply.chainId !== chainId || reply.seq !== seq) throw new Error("Replay acknowledgement mismatch");
}
