import { useTranslation } from "react-i18next";
import "./send/send.css";
import { ActivityPopover } from "./ActivityPopover.tsx";
import { ToolActivity } from "./run-stage/ToolActivity.tsx";
import { useAuiState } from "@assistant-ui/react";
import { toolKey } from "../../workbench/payloads/tool-runs/tool-key.ts";
import { turnActivity } from "./turn-activity.ts";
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

// Model-side stages without a running tool, including the reconnect fallback, read as one label; the popover keeps the detail.
const THINKING_STAGES = new Set(["preparing", "waiting", "thinking", "output", "processing"]);

export const OperationBar = memo(function OperationBar({ actions }: { actions: ChatActions }) {
  const { t } = useTranslation();
  const stage = useWorkbench((state) => currentRunStage(state)?.stage);
  const stageText = useWorkbench((state) => currentRunStage(state)?.text);
  const record = useWorkbench((state) => state.session.runStage);
  const operationStart = useWorkbench((state) => state.session.snapshot?.operation?.startedAt);
  const stageClock = record && record.stage === stage ? Date.parse(record.startedAt) : NaN;
  const startedAt = Number.isFinite(stageClock) ? stageClock : operationStart;
  // Plugin setStatus entries remain visible independently of the current stage.
  const statusEntries = useWorkbench((state) => state.session.extensionUi?.status || state.session.extensionUiRender?.status);
  const feedback = useWorkbench((state) => state.session.nativeFeedback);
  const working = useWorkbench((state) => state.session.extensionUi?.working);
  const connected = useWorkbench((state) => state.session.connection === "connected");
  const runningNative = feedback.findLast((item) => item.status === "running");
  const waiting = stage === "asking" || stage === "blocked";
  const cancelling = stage === "cancelling";
  const showWorking = stage && connected && stage !== "compacting" && stage !== "retry" && !cancelling && !waiting;
  const visible = stage && (!showWorking || working?.visible !== false);
  const detail = stageText || t("composer.operation.running", { action: safeText(runningNative?.action) || t("composer.operation.native") });
  const text = stage && THINKING_STAGES.has(stage) ? t("composer.operation.thinking") : detail;
  return (
    <Group id="operation-bar" hidden={!visible && !runningNative && !statusEntries?.length} className="pi-operation-bar operation-bar" gap={6} wrap="nowrap">
      {waiting ? <UnstyledButton type="button" id="operation-state" className="pi-operation-waiting" data-stage={stage} onClick={revealUserPrompt}>
        <StatusDot tone="warn" size={7} />
        <Text span size="xs">{text}</Text>
      </UnstyledButton> : visible || runningNative ? <ActivityPopover name="running" label={text} trigger={<>
        {stage === "retry" ? <StatusDot tone="warn" size={7} />
          : !connected || stage === "processing" ? <StatusDot tone="idle" size={7} />
          : <WorkingIndicator indicator={showWorking ? working?.indicator : undefined} />}
        <Text span id="operation-state" size="xs" role="status" data-stage={stage} title={text}>
          {text}{showWorking && working?.message ? <>{t("composer.operation.separator")}<AnsiText text={working.message} /></> : null}
        </Text>
        {connected && startedAt !== undefined && <StageElapsed key={startedAt} startedAt={startedAt} total={!Number.isFinite(stageClock)} />}
      </>}>
        {() => <>
          <Group className="pi-stage-detail" gap={8} align="baseline">
            <Text size="sm" fw={500}>{detail}</Text>
            {connected && Number.isFinite(stageClock) && operationStart !== undefined && <StageElapsed key={operationStart} startedAt={operationStart} total />}
          </Group>
          {cancelling && <Text id="operation-detail" size="xs" c="dimmed">{t("composer.operation.waiting")}</Text>}
          {connected && !cancelling && <RunningTools />}
        </>}
      </ActivityPopover> : null}
      {runningNative ? <Button type="button" size="compact-xs" variant="subtle" color="red" disabled={!connected || runningNative.cancellable !== true} onClick={() => void actions.cancelNativeAction(runningNative.requestId)}>{t("composer.operation.cancel")}</Button> : null}
      <ExtensionStatus entries={statusEntries} />
    </Group>
  );
});

function RunningTools() {
  const messages = useAuiState(({ thread }) => thread.messages);
  const runs = useWorkbench((state) => state.session.toolRuns);
  const sessionId = useWorkbench((state) => state.selectedSessionId);
  const operationId = useWorkbench((state) => state.session.snapshot?.operation?.operationId);
  const cells = useWorkbench((state) => state.session.snapshot?.kernel?.activeCells);
  const tools = turnActivity(messages).tools.filter(({ toolCallId }) => {
    const run = runs.get(toolKey(toolCallId, sessionId));
    return (run && run.operationId === operationId && !run.ended) || cells?.some((cell) => cell.toolCallId === toolCallId);
  });
  return <ToolActivity tools={tools} runningOnly />;
}

function StageElapsed({ startedAt, total }: { startedAt: number; total: boolean }) {
  const { t } = useTranslation();
  const elapsed = Math.max(0, useTicker(true) - startedAt);
  return <Text component="span" size="xs" c="dimmed" className="pi-stage-elapsed" data-clock={total ? "operation" : "stage"} data-elapsed-ms={elapsed}>
    {total ? t("composer.stage.total", { time: formatElapsed(elapsed) }) : formatElapsed(elapsed)}
  </Text>;
}
