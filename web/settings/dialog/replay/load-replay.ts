import { EventType, IncrementalSource, type eventWithTime } from "@rrweb/types";
import type { UiReplayChain } from "../../../../src/gateway/wire/web-types.ts";
import { t } from "../../../i18n/assemble-i18n.ts";
import { reloadOnUnauthorized } from "../../../workbench/store/requests/reload-on-unauthorized.ts";

export async function loadReplay(url: string, { chainId, lastSeq }: UiReplayChain, signal: AbortSignal) {
  const events: eventWithTime[] = [];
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
      if (!Array.isArray(chunk) || !chunk.length || (seq === 0 && (!chunk.some(e => e.type === EventType.Meta)
        || !chunk.some(e => e.type === EventType.FullSnapshot)))) throw new Error("Incomplete recording");
      for (const event of chunk) {
        // rrweb creates FontFace in the host realm, outside the replay CSP. Recording uses CSS fonts only.
        if (event.type === EventType.IncrementalSnapshot && event.data.source === IncrementalSource.Font) {
          throw new Error("Unexpected font event");
        }
        events.push(event);
      }
    } catch (cause) {
      throw new Error(t("replay.load.invalid", { seq }), { cause });
    }
  }
  return events;
}
