import { EventType, IncrementalSource, type eventWithTime } from "@rrweb/types";
import type { UiReplayChain } from "../../../../src/gateway/wire/web-types.ts";
import { t } from "../../../i18n/assemble-i18n.ts";
import { isRecord } from "../../../workbench/payloads/is-record.ts";
import { reloadOnUnauthorized } from "../../../workbench/store/requests/reload-on-unauthorized.ts";
import { REPLAY_PART_TAG } from "../../../workbench/store/recording/replay-part-constants.ts";

type Part = { id: string; index: number; count: number; text: string };

export async function loadReplay(url: string, { chainId, lastSeq }: UiReplayChain, signal: AbortSignal) {
  const events: eventWithTime[] = [];
  let full = false;
  let part: { id: string; count: number; texts: string[] } | undefined;
  // The recorder sends an oversized event as consecutive prk-part batches; join them back before rrweb sees the chain.
  function accept(event: eventWithTime) {
    if (!events.length && event.type !== EventType.Meta) throw new Error("Recording does not start with Meta");
    if (event.type === EventType.FullSnapshot) full = true;
    if (event.type === EventType.IncrementalSnapshot) {
      if (!full) throw new Error("Incremental event before snapshot");
      // rrweb creates FontFace in the host realm, outside the replay CSP. Recording uses CSS fonts only.
      if (event.data.source === IncrementalSource.Font) throw new Error("Unexpected font event");
    }
    events.push(event);
  }
  for (let seq = 0; seq <= lastSeq; seq++) {
    const response = await fetch(`${url}/${encodeURIComponent(chainId)}?seq=${seq}`, { signal }).catch((cause: unknown) => {
      throw new Error(t("replay.load.failed", { seq }), { cause });
    });
    if (response.status === 401) reloadOnUnauthorized();
    if (response.status === 404) throw new Error(t("replay.load.missing", { seq }));
    if (!response.ok) throw new Error(t("replay.load.failed", { seq }));
    try {
      const batch = await response.json() as { chainId: string; seq: number; payload: string };
      if (batch.chainId !== chainId || batch.seq !== seq) throw new Error("Unexpected replay batch");
      const bytes = Uint8Array.from(atob(batch.payload), c => c.charCodeAt(0));
      const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"), { signal });
      const chunk = await new Response(stream).json() as eventWithTime[];
      if (!Array.isArray(chunk) || !chunk.length) throw new Error("Empty replay batch");
      for (const event of chunk) {
        const piece = readPart(event);
        if (!piece) {
          if (part) throw new Error("Interrupted replay part");
          accept(event);
          continue;
        }
        if (piece.index === 0 && !part) part = { id: piece.id, count: piece.count, texts: [] };
        if (!part || piece.id !== part.id || piece.count !== part.count || piece.index !== part.texts.length) {
          throw new Error("Unexpected replay part");
        }
        part.texts.push(piece.text);
        if (part.texts.length < part.count) continue;
        accept(JSON.parse(part.texts.join("")) as eventWithTime);
        part = undefined;
      }
      if (seq === lastSeq && (part || !full)) throw new Error("Incomplete recording");
    } catch (cause) {
      throw new Error(t("replay.load.invalid", { seq }), { cause });
    }
  }
  return events;
}

function readPart(event: eventWithTime): Part | undefined {
  if (event.type !== EventType.Custom || event.data.tag !== REPLAY_PART_TAG) return;
  const { payload } = event.data;
  if (!isRecord(payload)) throw new Error("Invalid replay part");
  const { id, index, count, text } = payload;
  if (typeof id !== "string" || typeof text !== "string" || typeof index !== "number" || !Number.isInteger(index)
    || typeof count !== "number" || !Number.isInteger(count) || count < 1) throw new Error("Invalid replay part");
  return { id, index, count, text };
}
