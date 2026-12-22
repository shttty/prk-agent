import { useTranslation } from "react-i18next";
import { useState } from "react";
import { ActionIcon } from "@mantine/core";
import { IconPencil } from "@tabler/icons-react";
import { IconRefresh } from "@tabler/icons-react";
import { useWorkbench } from "../../../workbench/subscription/use-workbench.ts";
import { RERUN_LABELS, RerunDialog } from "./RerunDialog.tsx";
import type { RerunRequest } from "./RerunDialog.tsx";
import type { MessageCustom } from "../../conversation/conversation-types.ts";
import type { ChatActions } from "../../thread/chat-actions-types.ts";

type RerunMessageButtonsProps = { message: { role: string; metadata: { custom: MessageCustom } }; actions: ChatActions; onError: (text: string) => void };

export function RerunMessageButtons({ message, actions, onError }: RerunMessageButtonsProps) {
  const { t } = useTranslation();
  const hostState = useWorkbench((state) => state.session.snapshot?.state);
  const connected = useWorkbench((state) => state.session.connection === "connected");
  const nativePending = useWorkbench((state) => state.session.pending.has("nativeActionPending"));
  const [retrying, setRetrying] = useState(false);
  const [editing, setEditing] = useState(false);
  const [rerun, setRerun] = useState<RerunRequest | null>(null);
  const [dialogMounted, setDialogMounted] = useState(false);
  // Rerun moves this session or forks it. A sleeping session wakes on rerun, as on a new message.
  const liveIdle = ["idle", "sleeping"].includes(hostState ?? "") && connected && !nativePending;
  const retry = async () => {
    if (!liveIdle || retrying) return;
    setRetrying(true);
    try {
      if (!await actions.rerunMessage(message, { mode: "retry", destination: "here" })) onError(t("transcript.rerun.retryFailed"));
    } finally { setRetrying(false); }
  };
  const confirm = async (destination: "new" | "here") => {
    if (!rerun) return;
    setRerun(null);
    setEditing(true);
    try {
      if (!await actions.rerunMessage(message, { mode: rerun.mode, destination })) onError(destination === "new" ? t("transcript.rerun.forkFailed") : t("transcript.rerun.rollbackFailed"));
    } finally { setEditing(false); }
  };
  return <>
    {(liveIdle || retrying) && <ActionIcon data-action="retry-message" variant="subtle" size="sm" onClick={() => void retry()} loading={retrying} aria-label={t(RERUN_LABELS.retry)} title={t(RERUN_LABELS.retry)}><IconRefresh size={15} /></ActionIcon>}
    {(liveIdle || editing) && <ActionIcon data-action="edit-message" variant="subtle" size="sm" loading={editing} onClick={() => { setDialogMounted(true); setRerun({ mode: "edit", canFork: Boolean(message.metadata.custom.forkBeforeEntryId) }); }} aria-label={t(RERUN_LABELS.edit)} title={t(RERUN_LABELS.edit)}><IconPencil size={15} /></ActionIcon>}
    {dialogMounted ? <RerunDialog request={rerun} onClose={() => setRerun(null)} onConfirm={(destination) => void confirm(destination)} /> : null}
  </>;
}
