import { useTranslation } from "react-i18next";
import "./send/send.css";
import { memo } from "react";
import { Button, Flex, Text } from "@mantine/core";
import { IconArrowBackUp } from "@tabler/icons-react";
import type { ChatActions } from "../thread/chat-actions-types.ts";
import { useWorkbench } from "../../workbench/subscription/use-workbench.ts";
import { operationPromptRecorded } from "../conversation/messages/operation-prompt-recorded.ts";
import { readTaskInput } from "../../../shared/task-input/read-task-input.ts";
const QUEUE_GROUPS = [["steering", "composer.pending.steer"], ["followUp", "composer.pending.followUp"]] as const;
export const PendingQueue = memo(function PendingQueue({ actions }: { actions: ChatActions }) {
  const { t } = useTranslation();
  const separator = t("composer.pending.separator");
  const queuedMessages = useWorkbench((state) => state.session.snapshot?.queuedMessages);
  // The user's own opening prompt is already on show in the conversation (pendingUserMessages) until it is recorded.
  const receiving = useWorkbench((state) => {
    const { snapshot, localMessages } = state.session;
    const opening = snapshot?.operation?.requestIds[0];
    return opening && localMessages.get(opening)?.optimistic && !operationPromptRecorded(snapshot) ? null : snapshot?.receivingUserText;
  });
  const disabled = useWorkbench((state) => state.session.connection !== "connected" || state.session.pending.has("nativeActionPending"));
  const queuedGroups = QUEUE_GROUPS.map(([key, label]) => ({ key, label, texts: queuedMessages?.[key] ?? [] }));
  const hasQueuedMessages = queuedGroups.some((group) => group.texts.length > 0);
  return (
    hasQueuedMessages || typeof receiving === "string" ? <section className="pi-pending-queue" aria-label={t("composer.pending.label")}>
              <div className="pi-pending-queue-list">
                {typeof receiving === "string" ? <div data-stage="receiving"><Text className="pi-pending-queue-label" size="xs">{t("composer.pending.receiving")}</Text><ol><li>{queuePreview(receiving, separator) || t("composer.pending.image")}</li></ol></div> : null}
                {queuedGroups.filter((group) => group.texts.length).map((group) => <div key={group.key}><Text className="pi-pending-queue-label" size="xs">{t(group.label, { count: group.texts.length })}</Text><ol>{group.texts.map((text, index) => <li key={index}>{queuePreview(text, separator)}</li>)}</ol></div>)}
              </div>
              {hasQueuedMessages && (
                <Button id="restore-queued-messages" type="button" size="compact-xs" h={44} px={4} variant="subtle" color="var(--pi-ink-2)"
                  aria-label={t("composer.pending.retrieveLabel")} disabled={disabled}
                  onClick={() => void actions.executeNativeAction("dequeue", {}, { transcript: false })}>
                  <Flex component="span" direction="column" align="center" gap={3}>
                    <IconArrowBackUp size={17} aria-hidden="true" />
                    {t("composer.pending.retrieve")}
                  </Flex>
                </Button>
              )}
            </section> : null
  );
});

function queuePreview(input: string, separator: string) {
  const { text, parts } = readTaskInput(input);
  return [text, ...parts.map((part) => part.name || part.path?.split("/").pop() || part.type)].filter(Boolean).join(separator);
}
