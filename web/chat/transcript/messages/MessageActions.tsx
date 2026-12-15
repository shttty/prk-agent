import { useTranslation } from "react-i18next";
import { memo, useState } from "react";
import { Tooltip } from "@mantine/core";
import { Group, Text } from "@mantine/core";
import { ActionIcon } from "@mantine/core";
import { IconCopy, IconPencil, IconRefresh } from "@tabler/icons-react";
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
type MessageActionsProps = { role: string; custom: MessageCustom; content: readonly MessagePart[]; actions: ChatActions };

export const MessageActions = memo(function MessageActions({ role, custom, content, actions }: MessageActionsProps) {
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
  const text = typeof custom.copyText === "string" ? custom.copyText : contentText(content.filter((part) => part.type === "text"));
  const quote = () => {
    if (!text) return;
    attachQuote(actions, store.getSnapshot(), text, role, custom.entrySessionId, custom.live ? undefined : custom.entryId);
    setFeedback(t("transcript.actions.quoted"));
  };
  const copy = async () => setFeedback(await copyLiteral(text) ? t("transcript.actions.copied") : t("transcript.actions.failed"));
  const { sendState, sendError, sendUnconfirmable, requestId } = custom;
  const failed = sendState === "failed" || sendState === "unknown";
  if (!sendState && !text.trim()) return null;

  return (
    <Group className={`pi-message-actions${sendState ? " pi-message-send-actions" : ""}`} gap={2} wrap={failed ? "wrap" : "nowrap"}>
      {sendState ? <Text component="span" size="xs" role="status" mr={failed ? 4 : 0} className={`pi-message-status${failed ? " is-error" : ""}`} data-send-state={sendState} title={failed ? sendError : undefined}>
        {sendState === "sending" ? t("transcript.actions.sending") : sendFailureLabel(sendError)}
      </Text> : null}
      {mounted.feedback ? <Tooltip opened={Boolean(feedback)} label={<span data-copy-feedback="message" role="status" aria-live="polite">{feedback}</span>} position="top-end" withinPortal={false} color={feedback && feedback !== t("transcript.actions.quoted") && feedback !== t("transcript.actions.copied") ? "red" : undefined}><span className="pi-message-feedback-anchor" /></Tooltip> : null}
      {failed && requestId ? <>
        {!sendUnconfirmable ? <ActionIcon data-action="resend-local" variant="subtle" size="sm" onClick={() => void actions.resendLocalMessage(requestId)} aria-label={t("transcript.actions.resend")} title={t("transcript.actions.resendTitle")}><IconRefresh size={15} /></ActionIcon> : null}
        <ActionIcon data-action="edit-local" variant="subtle" size="sm" onClick={() => actions.editLocalMessage(requestId)} aria-label={t("transcript.actions.edit")} title={t("transcript.actions.editTitle")}><IconPencil size={15} /></ActionIcon>
      </> : null}
      {sendState !== "sending" && text ? <ActionIcon data-action="copy-message" variant="subtle" size="sm" onClick={() => void copy()} aria-label={t("transcript.actions.copy")} title={t("transcript.actions.copyTitle")}><IconCopy size={15} /></ActionIcon> : null}
      {reply ? <ForkMessageButton message={message} actions={actions} onError={setFeedback} /> : null}
      {rerunnable ? <RerunMessageButtons message={message} actions={actions} onError={setFeedback} /> : null}
      {!sendState ? mounted.menu ? <MessageMenu text={text} onQuote={quote} /> : <MessageMenuButton onClick={() => mount("menu")} /> : null}
    </Group>
  );
});
