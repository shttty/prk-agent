import { memo } from "react";
import { useTranslation } from "react-i18next";
import { Group, Text } from "@mantine/core";
import { IconAlertCircle, IconMail } from "@tabler/icons-react";
import { useAuiState } from "@assistant-ui/react";
import { useWorkbench } from "../../workbench/subscription/use-workbench.ts";
import { transcriptSnapshot } from "../../workbench/subscription/transcript-snapshot.ts";
import type { ChatActions } from "../thread/chat-actions-types.ts";
import { lastOperationOutcome } from "../transcript/last-operation-outcome.ts";
import { isBusy } from "../conversation/is-busy.ts";
import { ActivityPopover } from "./ActivityPopover.tsx";
import { ChildActivity } from "./ChildActivity.tsx";
import { HostActivity } from "./HostActivity.tsx";
import { OperationBar } from "./OperationBar.tsx";
import { LetterList } from "./LetterList.tsx";
import { turnActivity } from "./turn-activity.ts";
import { ContextUsage } from "./meta/ContextUsage.tsx";
import "./activity.css";

export const ComposerActivity = memo(function ComposerActivity({ actions }: { actions: ChatActions }) {
  const { t } = useTranslation();
  const busy = useWorkbench(isBusy);
  const operation = useWorkbench((state) => state.session.snapshot?.operation);
  const recentOperations = useWorkbench((state) => state.session.snapshot?.recentOperations);
  const usage = useWorkbench((state) => transcriptSnapshot(state)?.contextUsage);
  const sessionKey = useWorkbench((state) => `${state.selectedSessionId}:${state.session.streamId || ""}:${state.session.snapshot?.sessionId || ""}`);
  const outcome = lastOperationOutcome({ operation, recentOperations }, busy);
  const issue = outcome && (outcome.status === "unknown" || outcome.status === "failed") ? outcome : null;
  const label = issue?.status === "unknown" ? t("composer.activity.unknown") : t("composer.activity.failed");
  return <Group wrap="nowrap" gap={4} className="pi-composer-activity">
    <Group wrap="nowrap" gap={4} miw={0} flex={1} className="pi-composer-progress">
      <OperationBar actions={actions} />
      {!busy && <ChildActivity actions={actions} band={false} />}
      {!busy && <HostActivity />}
      {issue && <ActivityPopover name="issue" label={label} trigger={<><IconAlertCircle size={15} />{label}</>}>
        {() => <Text size="sm">{issue.text}</Text>}
      </ActivityPopover>}
    </Group>
    <ContextUsage key={sessionKey} usage={usage} actions={actions} sessionKey={sessionKey} short ringOnly={false} />
    <Letters />
  </Group>;
});

function Letters() {
  const { t } = useTranslation();
  const messages = useAuiState(({ thread }) => thread.messages);
  const { letters } = turnActivity(messages);
  if (!letters.length) return null;
  return <ActivityPopover name="letters" align="end" label={t("composer.activity.letters", { count: letters.length })} trigger={<><IconMail size={16} />{letters.length}</>}>
    {(close) => <LetterList letters={letters} close={close} />}
  </ActivityPopover>;
}
