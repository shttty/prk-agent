import { isPayload } from "../../../payload/is-payload.ts";
import { sameCell } from "./same-cell.ts";

/** A kernel-event custom message (checkpoint or finished) as the Gateway writes it. */
export type KernelEventMessage = {
  content?: unknown;
  outputPreview?: { preview?: string };
  details: { sessionId: string; kernelId?: string; cellId: string; toolCallId: string; kind: string; eventId: string; step?: number; startedAt?: number; outcome?: string; finishedAt?: number; reason?: string; cause?: string; elapsedMs?: number; activeMs?: number; truncated?: boolean; imageCount?: number;
    kernelFooter?: unknown;
    kernelResults?: unknown;
    lateCallbacks?: readonly { name: string }[] };
};

function isKernelEventMessage(message: unknown): message is KernelEventMessage {
  return isPayload(message) && message.role === "custom" && message.customType === "kernel-event" && isPayload(message.details)
    && ["sessionId", "cellId", "toolCallId", "kind", "eventId"].every((key) => isPayload(message.details) && typeof message.details[key] === "string");
}

// Rows and turn groups share the loaded history. Keep all candidates: a later event may belong to another cell.
const eventsByHistory = new WeakMap<readonly unknown[], Map<string, KernelEventMessage[]>>();
export function selectKernelEvent(messages: readonly unknown[] | undefined, sessionId: string, toolCallId: string, kind: "checkpoint" | "finished", identity: object | null | undefined): KernelEventMessage | undefined {
  if (!messages) return undefined;
  let byCall = eventsByHistory.get(messages);
  if (!byCall) {
    byCall = Map.groupBy(messages.filter(isKernelEventMessage), (message) => message.details.toolCallId);
    eventsByHistory.set(messages, byCall);
  }
  return byCall.get(toolCallId)?.findLast((message) => message.details.sessionId === sessionId && message.details.kind === kind
    && message.details.eventId === `${message.details.cellId}:${kind === "finished" ? "finished" : `checkpoint:${message.details.step}`}`
    && (!identity || sameCell({ ...identity, sessionId }, message.details)));
}
