import { EventType, type eventWithTime } from "@rrweb/types";
import { isRecord } from "../../payloads/is-record.ts";
import { readJsonResponse } from "../requests/read-json-response.ts";
import { reloadOnUnauthorized } from "../requests/reload-on-unauthorized.ts";
import { REPLAY_PART_TAG } from "./replay-part-constants.ts";

const pageId = crypto.randomUUID();
const entry = document.querySelector<HTMLScriptElement>('script[type="module"][src*="/assets/"]');
const version = entry && new URL(entry.src).pathname.split("/").pop()?.slice(0, 96) || "dev";
// The Gateway answers 413 above this; a smaller HTTP request limit still surfaces as that 413.
const BODY_BYTES = 1024 * 1024;

/** A snapshot chain. Only the serial upload queue advances `seq`, so each chain stays contiguous. */
export type ReplayChain = { id: string; seq: number };

/** Posts events in order. An oversized batch is halved; a single oversized event goes as ordered `prk-part` batches. */
export async function uploadReplayBatch(apiRoot: string, chain: ReplayChain, events: eventWithTime[], signal: AbortSignal) {
  signal.throwIfAborted();
  const body = await encodeBatch(chain.id, chain.seq, events, signal);
  if (body.size <= BODY_BYTES) return postBatch(apiRoot, chain, body, signal);
  if (events.length > 1) {
    const half = Math.ceil(events.length / 2);
    await uploadReplayBatch(apiRoot, chain, events.slice(0, half), signal);
    return uploadReplayBatch(apiRoot, chain, events.slice(half), signal);
  }
  const [event] = events;
  if (event) await uploadParts(apiRoot, chain, event, signal);
}

// Every part must fit before the first is sent, because each part names the final count.
async function uploadParts(apiRoot: string, chain: ReplayChain, event: eventWithTime, signal: AbortSignal) {
  const text = JSON.stringify(event);
  const id = crypto.randomUUID();
  for (let size = Math.ceil(text.length / 2); ; size = Math.ceil(size / 2)) {
    const count = Math.ceil(text.length / size);
    const bodies: Blob[] = [];
    for (let index = 0; index < count; index++) {
      const part: eventWithTime = {
        type: EventType.Custom, timestamp: event.timestamp,
        data: { tag: REPLAY_PART_TAG, payload: { id, index, count, text: text.slice(index * size, (index + 1) * size) } },
      };
      const body = await encodeBatch(chain.id, chain.seq + index, [part], signal);
      if (body.size > BODY_BYTES) break;
      bodies.push(body);
    }
    if (bodies.length < count) continue;
    for (const body of bodies) await postBatch(apiRoot, chain, body, signal);
    return;
  }
}

async function encodeBatch(chainId: string, seq: number, events: eventWithTime[], signal: AbortSignal) {
  let start = Infinity;
  let end = -Infinity;
  const marks: number[] = [];
  for (const event of events) {
    start = Math.min(start, event.timestamp);
    end = Math.max(end, event.timestamp);
    if (event.type === EventType.Custom && event.data.tag === "prk" && isRecord(event.data.payload) && event.data.payload.kind === "mark") {
      marks.push(event.timestamp);
    }
  }
  const stream = new Blob([JSON.stringify(events)]).stream().pipeThrough(new CompressionStream("gzip"), { signal });
  const bytes = new Uint8Array(await new Response(stream).arrayBuffer());
  signal.throwIfAborted();
  let binary = "";
  for (let i = 0; i < bytes.length; i += 32768) binary += String.fromCharCode(...bytes.subarray(i, i + 32768));
  return new Blob([JSON.stringify({ pageId, chainId, seq, start, end, version, marks, payload: btoa(binary) })], { type: "application/json" });
}

async function postBatch(apiRoot: string, chain: ReplayChain, body: Blob, signal: AbortSignal) {
  const response = await fetch(`${apiRoot}/ui/replays`, {
    method: "POST", body, signal: AbortSignal.any([signal, AbortSignal.timeout(15_000)]),
  });
  const text = await response.text();
  signal.throwIfAborted();
  if (response.status === 401) reloadOnUnauthorized();
  const reply = readJsonResponse(text, response.status);
  if (!isRecord(reply) || reply.chainId !== chain.id || reply.seq !== chain.seq) throw new Error("Replay acknowledgement mismatch");
  chain.seq++;
}
