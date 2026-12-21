import { safeText } from "../../../workbench/payloads/safe-text.js";
import { trimDisplay } from "../messages/trim-display.ts";
import { makeAssistantMessage } from "../messages/make-assistant-message.ts";
import type { projectLiveTools } from "./project-live-tools.ts";
import { thinkingPart } from "../messages/thinking-part.ts";
import type { LiveSession, MessagePart, MessageStatus, TranscriptMessage } from "../conversation-types.ts";

/**
 * One live assistant turn per operation. Text and thinking segments carry how many tool runs
 * of that operation had started when the segment began, so they and tool rows
 * interleave in arrival order. Tools already placed by the snapshot are skipped
 * but still counted, which keeps segment positions stable after a refresh.
 */
export function appendLiveOperations(output: TranscriptMessage[], session: LiveSession, live: ReturnType<typeof projectLiveTools>, label?: string) {
  const operations = new Set([...session.streams.keys(), ...live.activeIds]);
  for (const operationId of operations) {
    const segments = session.streams.get(operationId)?.filter((segment) => safeText(segment.text)) ?? [];
    const tools = live.tools.get(operationId) ?? [];
    const streaming = session.extensionUiRender?.streaming;
    const transformed = streaming?.operationId === operationId ? safeText(streaming.text) : "";
    const textSegments = segments.filter((segment) => segment.part !== "thinking");
    let displaySegments = segments;
    if (transformed) {
      // A plugin message renderer rewrites the reply text only; thinking segments keep their place.
      const raw = textSegments.map((segment) => segment.text).join("");
      if (transformed.startsWith(raw) && textSegments.length) {
        const last = textSegments.at(-1);
        displaySegments = segments.map((segment) => segment === last ? { ...segment, text: `${segment.text}${transformed.slice(raw.length)}` } : segment);
      } else if (!live.tools.has(operationId)) {
        displaySegments = [...segments.filter((segment) => segment.part === "thinking"), { afterTools: 0, text: transformed }];
      }
    }
    const parts: MessagePart[] = [];
    let cursor = 0;
    let running = false;
    const emitTools = (limit: number) => {
      for (let next = tools[cursor]; next && next.slot < limit; next = tools[cursor]) {
        cursor += 1;
        if (next.part.artifact?.running) running = true;
        parts.push(next.part);
      }
    };
    const completion = session.operations.get(operationId)?.completion;
    const interrupted = completion && completion.status !== "completed";
    for (const segment of displaySegments) {
      emitTools(Number(segment.afterTools) || 0);
      const part = segment.part === "thinking" ? thinkingPart(segment.text, label)
        : { type: "text" as const, text: trimDisplay(segment.text), ...(interrupted ? { interrupted } : {}) };
      if (part) parts.push(part);
    }
    emitTools(Number.POSITIVE_INFINITY);
    if (!parts.length) continue;
    const status: MessageStatus = !completion || running ? { type: "running" } : { type: "complete", reason: "stop" };
    const copyText = textSegments.map((segment) => segment.text).join("\n");
    output.push(makeAssistantMessage(parts, `live-${operationId}`, new Date(), status, { live: true, operationId, copyText }));
  }
}
