import { t } from "../../../i18n/assemble-i18n.ts";
import { safeText } from "../../../workbench/payloads/safe-text.js";
import type { NativeFeedback } from "../../../workbench/store/store-types.ts";
import { makeTextMessage } from "./make-text-message.ts";
import { nativePayloadText } from "./native-payload-text.ts";

const statusLabels = { completed: "chat.feedback.completed", cancelled: "chat.feedback.cancelled", failed: "chat.feedback.failed", unavailable: "chat.feedback.unavailable", running: "chat.feedback.running", unknown: "chat.feedback.unknown" } as const;
const feedbackKeys = new Map(Object.entries(statusLabels));

export function makeNativeFeedbackMessage(feedback: NativeFeedback, id: string, createdAt: Date) {
  const status = safeText(feedback.status) || "unknown";
  const action = safeText(feedback.action) || "native";
  const command = (safeText(feedback.command) || action).replace(/^\/+/, "");
  const message = safeText(feedback.message).trim();
  // eslint-disable-next-line no-restricted-syntax -- Match the native progress message sent by the Gateway.
  const boilerplate = message === `/${action} completed.` || message === "正在执行…"
    || (action === "compact" && status === "cancelled" && /^compaction (?:cancelled|aborted)\.?$/i.test(message));
  const payload = nativePayloadText(action, feedback.data, status);
  const text = [t("chat.feedback.heading", { command, status: t(feedbackKeys.get(status) ?? statusLabels.unknown) }), !boilerplate && message, payload].filter(Boolean).join("\n");
  return makeTextMessage(text, id, createdAt, "system", { nativeFeedback: true, requestId: safeText(feedback.requestId), status, action, ...(feedback.data === undefined ? {} : { data: feedback.data }) });
}
