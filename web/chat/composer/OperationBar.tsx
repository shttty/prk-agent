import { useTranslation } from "react-i18next";
import "./send/send.css";
import { memo } from "react";
import { Button, Group, Text, UnstyledButton } from "@mantine/core";
import { safeText } from "../../workbench/payloads/safe-text.js";
import type { ChatActions } from "../thread/chat-actions-types.ts";
import { useWorkbench } from "../../workbench/subscription/use-workbench.ts";
import { WorkingIndicator } from "../extension-ui/WorkingIndicator.tsx";
import { ExtensionStatus } from "../extension-ui/ExtensionStatus.tsx";
import { AnsiText } from "../ansi/AnsiText.tsx";
import StatusDot from "../../design-system/status-dot/StatusDot.tsx";
import { formatElapsed } from "../transcript/tool-calls/format-elapsed.ts";
import { useTicker } from "../transcript/tool-calls/use-ticker.ts";
import { currentRunStage } from "./run-stage/current-run-stage.ts";
import { revealUserPrompt } from "./reveal-user-prompt.ts";
export const OperationBar = memo(function OperationBar({ actions }: { actions: ChatActions }) {
  const { t } = useTranslation();
  const stage = useWorkbench((state) => currentRunStage(state)?.stage);
  const stageText = useWorkbench((state) => currentRunStage(state)?.text);
  const record = useWorkbench((state) => state.session.runStage);
  const startedAt = record && record.stage === stage ? Date.parse(record.startedAt) : NaN;
  // Plugin setStatus entries share the running strip above the composer.
  const statusEntries = useWorkbench((state) => state.session.extensionUi?.status || state.session.extensionUiRender?.status);
  const feedback = useWorkbench((state) => state.session.nativeFeedback);
  const working = useWorkbench((state) => state.session.extensionUi?.working);
  const connected = useWorkbench((state) => state.session.connection === "connected");
  const runningNative = feedback.findLast((item) => item.status === "running");
  const waiting = stage === "asking" || stage === "blocked";
  const cancelling = stage === "cancelling";
  const showWorking = stage && connected && stage !== "compacting" && stage !== "retry" && !cancelling && !waiting;
  const visible = stage && (!showWorking || working?.visible !== false);
  const text = stageText || t("composer.operation.running", { action: safeText(runningNative?.action) || t("composer.operation.native") });
  return (
    <Group id="operation-bar" hidden={!visible && !runningNative && !statusEntries?.length} className="pi-operation-bar operation-bar" gap={6} wrap="nowrap">
      {waiting ? <UnstyledButton id="operation-state" className="pi-operation-waiting" data-stage={stage} onClick={revealUserPrompt}>
        <StatusDot tone="warn" size={7} />
        <Text span size="xs">{text}</Text>
      </UnstyledButton> : visible || runningNative ? <>
        {stage === "retry" ? <StatusDot tone="warn" size={7} />
          : stage === "processing" ? <StatusDot tone="idle" size={7} />
          : <WorkingIndicator indicator={showWorking ? working?.indicator : undefined} />}
        <Text id="operation-state" size="xs" role="status" data-stage={stage} title={text}>
          {text}{showWorking && working?.message ? <>{t("composer.operation.separator")}<AnsiText text={working.message} /></> : null}
        </Text>
        {Number.isFinite(startedAt) ? <StageElapsed key={startedAt} startedAt={startedAt} /> : null}
      </> : null}
      {cancelling ? <Text id="operation-detail" size="xs" c="dimmed">{t("composer.operation.waiting")}</Text> : null}
      {runningNative ? <Button type="button" size="compact-xs" variant="subtle" color="red" disabled={!connected || runningNative.cancellable !== true} onClick={() => void actions.cancelNativeAction(runningNative.requestId)}>{t("composer.operation.cancel")}</Button> : null}
      <ExtensionStatus entries={statusEntries} />
    </Group>
  );
});

function StageElapsed({ startedAt }: { startedAt: number }) {
  const elapsed = Math.max(0, useTicker(true) - startedAt);
  return <Text component="span" size="xs" c="dimmed" className="pi-stage-elapsed" data-elapsed-ms={elapsed}>
    {formatElapsed(elapsed)}
  </Text>;
}
