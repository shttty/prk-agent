import type { assembleShiki } from "./shiki/assemble-shiki.ts";
import type { HighlightReply, HighlightRequest } from "./code-types.ts";

const documents = new Map<number, ReturnType<typeof assembleShiki>>();

self.onmessage = ({ data }: MessageEvent<HighlightRequest>) => { void handle(data); };

async function handle(request: HighlightRequest) {
  const { id } = request;
  if ("close" in request) {
    documents.delete(id);
    return;
  }
  try {
    if ("log" in request) {
      const { tokenizeLog } = await import("./log/tokenize-log.ts");
      self.postMessage({ id, log: tokenizeLog(request.log) } satisfies HighlightReply);
      return;
    }
    const { revision, scheme, from, to, text } = request;
    if (revision === 1) documents.set(id, import("./shiki/assemble-shiki.ts").then(module => module.assembleShiki(request.language, scheme)));
    const ready = documents.get(id);
    if (!ready) return;
    // All edits await the same promise in delivery order; no further yield before posting the delta.
    const { replace, foreground, background } = await ready;
    if (!documents.has(id)) return;
    const patch = replace(from, to, text);
    self.postMessage({ id, revision, foreground, background, ...patch } satisfies HighlightReply);
  } catch (error) {
    if ("log" in request || documents.delete(id)) {
      self.postMessage({ id, error: String(error) } satisfies HighlightReply);
    }
  }
}
