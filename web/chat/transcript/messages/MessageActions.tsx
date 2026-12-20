import { useTranslation } from "react-i18next";
import { memo, useState } from "react";
import { Tooltip } from "@mantine/core";
import { Group, Text } from "@mantine/core";
import { ActionIcon } from "@mantine/core";
import { IconCopy, IconPencil, IconQuote, IconRefresh } from "@tabler/icons-react";
import { QuoteComment } from "./quotes/QuoteComment.tsx";
import { activeLanguage } from "../../../i18n/language-preference.ts";
import { contentText } from "../../conversation/content-text.ts";
import { copyLiteral } from "../../clipboard/copy-literal.ts";
import { useWorkbenchStore } from "../../../workbench/subscription/use-workbench-store.ts";
import type { MessageCustom, MessagePart } from "../../conversation/conversation-types.ts";
import type { ChatActions } from "../../thread/chat-actions-types.ts";
import { ForkMessageButton } from "./ForkMessageButton.tsx";
import { RerunMessageButtons } from "./RerunMessageButtons.tsx";
import { useFeedback } from "./use-feedback.ts";
import { MessageMenu } from "./MessageMenu.tsx";
import { MessageMenuButton } from "./MessageMenuButton.tsx";
import { attachQuote } from "./quotes/attach-quote.ts";
import { sendFailureLabel } from "./send-failure-label.ts";
const clock = new Intl.DateTimeFormat(activeLanguage, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
type MessageActionsProps = { messageId: string; role: string; custom: MessageCustom; content: readonly MessagePart[]; actions: ChatActions };

export const MessageActions = memo(function MessageActions({ messageId, role, custom, content, actions }: MessageActionsProps) {
  const { t } = useTranslation();
  const [feedback, setFeedbackText] = useFeedback();
  // Overlays (feedback tooltip, menu) mount on first use only: most messages are never touched.
  const [mounted, setMounted] = useState({ feedback: false, menu: false });
  const mount = (overlay: "feedback" | "menu") => setMounted((current) => (current[overlay] ? current : { ...current, [overlay]: true }));
  const setFeedback = (text: string) => { mount("feedback"); setFeedbackText(text); };
  const message = { role, metadata: { custom } };
  const reply = role === "assistant" && !custom.nativeFeedback;
  // Attachment lines are part of rerunText; references are not.
  const rerunnable = role === "user" && !custom.peerMessage && typeof custom.entryId === "string" && typeof custom.rerunText === "string"
    && !(Array.isArray(custom.references) && custom.references.length);
  const store = useWorkbenchStore();
  const report = custom.peerMessage?.report;
  const source = custom.turnActions || custom;
  const text = report && report.kind !== "text" ? report.summary : source.copyText ?? contentText(content.filter((part) => part.type === "text"));
  const [comment, setComment] = useState(false);
  const quote = (note?: string) => {
    if (!text) return;
    attachQuote(actions, store.getSnapshot(), text, report ? "peer" : role, source.entrySessionId, custom.live ? undefined : source.entryId, note, { messageId });
    setComment(false);
    setFeedback(t("transcript.actions.quoted"));
  };
  const copy = async () => setFeedback(await copyLiteral(text) ? t("transcript.actions.copied") : t("transcript.actions.failed"));
  const { sendState, sendError, sendUnconfirmable, requestId } = custom;
  const pendingLabels = { sending: "transcript.actions.sending", compacting: "transcript.actions.compacting", starting: "transcript.actions.starting" } as const;
  const failed = sendState === "failed" || sendState === "unknown";
  if (!sendState && !text.trim()) return null;

  return (
    <Group className={`pi-message-actions${sendState ? " pi-message-send-actions" : ""}`} gap={7} wrap={failed ? "wrap" : "nowrap"}>
      {sendState ? <Text component="span" size="xs" role="status" mr={failed ? 4 : 0} className={`pi-message-status${failed ? " is-error" : ""}`} data-send-state={sendState} title={failed ? sendError : undefined}>
        {failed ? sendFailureLabel(sendError) : t(pendingLabels[sendState])}
      </Text> : null}
      {mounted.feedback ? <Tooltip opened={Boolean(feedback)} label={<span data-copy-feedback="message" role="status" aria-live="polite">{feedback}</span>} position="top-end" withinPortal={false} color={feedback && feedback !== t("transcript.actions.quoted") && feedback !== t("transcript.actions.copied") ? "red" : undefined}><span className="pi-message-feedback-anchor" /></Tooltip> : null}
      {failed && requestId ? <>
        {!sendUnconfirmable ? <ActionIcon data-action="resend-local" variant="subtle" size="sm" onClick={() => void actions.resendLocalMessage(requestId)} aria-label={t("transcript.actions.resend")} title={t("transcript.actions.resendTitle")}><IconRefresh size={15} /></ActionIcon> : null}
        <ActionIcon data-action="edit-local" variant="subtle" size="sm" onClick={() => actions.editLocalMessage(requestId)} aria-label={t("transcript.actions.edit")} title={t("transcript.actions.editTitle")}><IconPencil size={15} /></ActionIcon>
      </> : null}
      {sendState !== "sending" && text ? <ActionIcon data-action="copy-message" variant="subtle" size="sm" onClick={() => void copy()} aria-label={t("transcript.actions.copy")} title={t("transcript.actions.copyTitle")}><IconCopy size={15} /></ActionIcon> : null}
      {!sendState && text && <ActionIcon data-action="reference-message" variant="subtle" size="sm" onClick={() => quote()} aria-label={t("transcript.menu.quote")} title={t("transcript.menu.quote")}><IconQuote size={18} /></ActionIcon>}
      {reply ? <ForkMessageButton message={message} actions={actions} onError={setFeedback} /> : null}
      {rerunnable ? <RerunMessageButtons message={message} actions={actions} onError={setFeedback} /> : null}
      {!sendState ? mounted.menu ? <MessageMenu text={text} onQuote={() => quote()} onComment={() => setComment(true)} /> : <MessageMenuButton onClick={() => mount("menu")} /> : null}
      {reply && custom.sdkTimestamp && <Text component="time" size="xs" c="dimmed" ml={4}>{clock.format(custom.sdkTimestamp)}</Text>}
      {comment && <QuoteComment text={text} onClose={() => setComment(false)} onConfirm={quote} />}
    </Group>
  );
});
