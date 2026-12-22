import { t } from "../../../i18n/assemble-i18n.ts";
import { safeText } from "../../../workbench/payloads/safe-text.js";
import type { NativeFeedback } from "../../../workbench/store/store-types.ts";
import { makeTextMessage } from "./make-text-message.ts";
import { nativePayloadText } from "./native-payload-text.ts";

const statusLabels = { completed: "chat.feedback.completed", cancelled: "chat.feedback.cancelled", failed: "chat.feedback.failed", unavailable: "chat.feedback.unavailable", running: "chat.feedback.running", unknown: "chat.feedback.unknown" } as const;
const compactLabels = { completed: "chat.feedback.compact.completed", cancelled: "chat.feedback.compact.cancelled", failed: "chat.feedback.compact.failed", running: "chat.feedback.compact.running" } as const;
const feedbackKeys = new Map(Object.entries(statusLabels));
const compactKeys = new Map(Object.entries(compactLabels));

/** A typed command's outcome in the transcript: a plain status line, then the details the command returned. */
export function makeNativeFeedbackMessage(feedback: NativeFeedback, id: string, createdAt: Date) {
  const status = safeText(feedback.status) || "unknown";
  const action = safeText(feedback.action) || "native";
  const message = safeText(feedback.message).trim();
  const boilerplate = message === `/${action} completed.`
    || (action === "compact" && status === "cancelled" && /^compaction (?:cancelled|aborted)\.?$/i.test(message));
  const payload = nativePayloadText(action, feedback.data, status);
  const label = (action === "compact" ? compactKeys.get(status) : undefined) ?? feedbackKeys.get(status) ?? statusLabels.unknown;
  const text = [t(label), !boilerplate && message, payload].filter(Boolean).join("\n");
  return makeTextMessage(text, id, createdAt, "system", { nativeFeedback: true, requestId: safeText(feedback.requestId), status, action, ...(feedback.data === undefined ? {} : { data: feedback.data }) });
}
