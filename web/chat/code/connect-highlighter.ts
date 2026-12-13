import type { HighlightCommand, HighlightReply, HighlightRequest } from "./code-types.ts";

let worker: Worker | undefined;
let nextId = 0;
const receivers = new Map<number, (reply: HighlightReply) => void>();

export function connectHighlighter(receive: (reply: Exclude<HighlightReply, { error: string }>) => void) {
  const id = ++nextId;
  try {
    worker ??= startWorker();
    receivers.set(id, reply => {
      if ("error" in reply) {
        receivers.delete(id);
        console.error(`[${new Date().toISOString()}] Highlighting ${id} failed`, reply.error);
        return;
      }
      if ("log" in reply) receivers.delete(id);
      receive(reply);
    });
  } catch (error) {
    console.error(`[${new Date().toISOString()}] Cannot start highlighting`, error);
  }
  return {
    send(command: HighlightCommand) {
      if (receivers.has(id)) worker?.postMessage({ id, ...command } satisfies HighlightRequest);
    },
    close() {
      if (receivers.delete(id)) worker?.postMessage({ id, close: true } satisfies HighlightRequest);
    },
  };
}

function startWorker() {
  const current = new Worker(new URL("./highlight-worker.ts", import.meta.url), { type: "module" });
  current.onmessage = ({ data }: MessageEvent<HighlightReply>) => receivers.get(data.id)?.(data);
  current.onerror = current.onmessageerror = (event: Event) => {
    console.error(`[${new Date().toISOString()}] Highlighting worker failed`, event);
    current.terminate();
    receivers.clear();
    worker = undefined;
  };
  return current;
}
