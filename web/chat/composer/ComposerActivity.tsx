import { memo } from "react";
import { useTranslation } from "react-i18next";
import { Group, Text } from "@mantine/core";
import { IconAlertCircle } from "@tabler/icons-react";
import { useWorkbench } from "../../workbench/subscription/use-workbench.ts";
import type { ChatActions } from "../thread/chat-actions-types.ts";
import { lastOperationOutcome } from "../transcript/last-operation-outcome.ts";
import { isBusy } from "../conversation/is-busy.ts";
import { ActivityPopover } from "./ActivityPopover.tsx";
import { OperationBar } from "./OperationBar.tsx";
import "./activity.css";

export const ComposerActivity = memo(function ComposerActivity({ actions }: { actions: ChatActions }) {
  const { t } = useTranslation();
  const busy = useWorkbench(isBusy);
  const operation = useWorkbench((state) => state.session.snapshot?.operation);
  const recentOperations = useWorkbench((state) => state.session.snapshot?.recentOperations);
  const outcome = lastOperationOutcome({ operation, recentOperations }, busy);
  const issue = outcome && (outcome.status === "unknown" || outcome.status === "failed") ? outcome : null;
  const label = issue?.status === "unknown" ? t("composer.activity.unknown") : t("composer.activity.failed");
  return <Group wrap="nowrap" gap={4} className="pi-composer-activity">
    <Group wrap="nowrap" gap={4} miw={0} flex={1} className="pi-composer-progress">
      <OperationBar actions={actions} />
      {issue && <ActivityPopover name="issue" label={label} trigger={<><IconAlertCircle size={15} />{label}</>}>
        {() => <Text size="sm">{issue.text}</Text>}
      </ActivityPopover>}
    </Group>
  </Group>;
});
