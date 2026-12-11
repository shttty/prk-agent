import "./send/send.css";
import { memo } from "react";
import { Text } from "@mantine/core";
import { Button } from "@mantine/core";
import { IconArrowBackUp } from "@tabler/icons-react";
import type { ChatActions } from "../thread/chat-actions-types.ts";
import { useWorkbench } from "../../workbench/subscription/use-workbench.ts";
import { operationPromptRecorded } from "../conversation/messages/operation-prompt-recorded.ts";
import { splitSessionReferences } from "../conversation/history/split-session-references.ts";
const QUEUE_GROUPS = [["steering", "补充当前任务"], ["followUp", "排到下一轮"]] as const;
export const PendingQueue = memo(function PendingQueue({ actions }: { actions: ChatActions }) {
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
    hasQueuedMessages || typeof receiving === "string" ? <section className="pi-pending-queue" aria-label="已提交的消息">
              <div className="pi-pending-queue-list">
                {typeof receiving === "string" ? <div data-stage="receiving"><Text className="pi-pending-queue-label" size="xs">已接收 · 正在加入对话</Text><ol><li>{queuePreview(receiving) || "图片消息"}</li></ol></div> : null}
                {queuedGroups.filter((group) => group.texts.length).map((group) => <div key={group.key}><Text className="pi-pending-queue-label" size="xs">{group.label} · {group.texts.length}</Text><ol>{group.texts.map((text, index) => <li key={index}>{queuePreview(text)}</li>)}</ol></div>)}
              </div>
              {hasQueuedMessages ? <Button id="restore-queued-messages" type="button" size="compact-xs" variant="subtle" color="gray" leftSection={<IconArrowBackUp size={14} />} disabled={disabled} onClick={() => void actions.executeNativeAction("dequeue", {}, { transcript: false })}>取回全部待发送文本</Button> : null}
            </section> : null
  );
});

function queuePreview(input: string) {
  const { text, references } = splitSessionReferences(input);
  return references.length ? `${text} · 会话：${references.map(({ name }) => name).join("、")}` : text;
}
