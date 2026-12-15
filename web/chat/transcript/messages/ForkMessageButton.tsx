import { useTranslation } from "react-i18next";
import { useState } from "react";
import { ActionIcon } from "@mantine/core";
import type { MessageCustom } from "../../conversation/conversation-types.ts";
import type { ChatActions } from "../../thread/chat-actions-types.ts";
import { IconGitFork } from "@tabler/icons-react";

type ForkMessageButtonProps = { message: { role: string; metadata: { custom: MessageCustom } }; actions: ChatActions; onError: (text: string) => void };

export function ForkMessageButton({ message, actions, onError }: ForkMessageButtonProps) {
  const { t } = useTranslation();
  const [forking, setForking] = useState(false);
  const entryId = message.metadata.custom.forkEntryId;
  if (typeof entryId !== "string" || !entryId) return null;
  const fork = async () => {
    if (forking) return;
    setForking(true);
    try {
      if (!await actions.forkMessage(message)) onError(t("transcript.fork.failed"));
    } finally { setForking(false); }
  };
  return <ActionIcon data-action="fork-message" variant="subtle" size="sm" onClick={() => void fork()} disabled={forking} loading={forking} aria-label={t("transcript.fork.label")} title={forking ? t("transcript.fork.pending") : t("transcript.fork.title")}><IconGitFork size={15} /></ActionIcon>;
}
