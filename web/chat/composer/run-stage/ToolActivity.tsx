import { Stack, Text } from "@mantine/core";
import { useTranslation } from "react-i18next";
import type { ToolCallPart } from "../../conversation/conversation-types.ts";
import type { ToolRowProps } from "../../transcript/tool-calls/tool-row-types.ts";
import { KernelCellPart } from "../../transcript/tool-calls/kernel-cell/KernelCellPart.tsx";
import { toolTitle } from "../../transcript/tool-calls/tool-title.ts";
import { toolObservation } from "../../transcript/tool-calls/tool-observation.ts";
import { toolState } from "../../transcript/tool-calls/tool-state.ts";
import { TOOL_STATE_ICONS } from "../../transcript/tool-calls/tool-call-constants.ts";

type ToolActivityProps = { tools: ToolCallPart[]; runningOnly?: boolean };

export function ToolActivity({ tools, runningOnly }: ToolActivityProps) {
  const Row = runningOnly ? RunningRow : ActivityRow;
  return <Stack gap={4}>
    {tools.map((part) => part.toolName === "kernel_code"
      ? <KernelCellPart key={part.toolCallId} {...part} Row={Row} />
      : <Row key={part.toolCallId} {...part} />)}
  </Stack>;
}

function RunningRow(props: ToolRowProps) {
  return toolState(props, props.kernelCell) === "running" && !props.kernelCell?.waitingForAsk ? <ActivityRow {...props} /> : null;
}

function ActivityRow(props: ToolRowProps) {
  const { t } = useTranslation();
  const { kernelCell, artifact, toolName, result, title, argsText } = props;
  const state = toolState(props, kernelCell);
  const Icon = TOOL_STATE_ICONS[state];
  const label = t(({ running: "toolCalls.row.running", interrupted: "toolCalls.row.interrupted", unknown: "toolCalls.row.unknown", error: "toolCalls.row.failed", pending: "toolCalls.row.pending", done: "toolCalls.row.done" } as const)[state]);
  const progress = toolObservation(state, toolName, result, artifact?.output ?? "", kernelCell);
  return <details className="pi-activity-item" data-state={state}>
    <summary><Icon size={15} /> {title || toolTitle(toolName)} · {label}</summary>
    {argsText && <Text component="pre" size="xs" ff="monospace" style={{ whiteSpace: "pre-wrap" }}>{argsText}</Text>}
    {progress && <Text size="xs">{progress}</Text>}
  </details>;
}
