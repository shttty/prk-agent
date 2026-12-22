import { Stack } from "@mantine/core";
import { useContext } from "react";
import type { ToolCallPart } from "../../conversation/conversation-types.ts";
import type { ToolRowProps } from "../../transcript/tool-calls/tool-row-types.ts";
import { PresentationContext } from "../../transcript/presentation-context.ts";
import { ImageViewerProvider } from "../../transcript/image-viewer/ImageViewerProvider.tsx";
import { KernelCellPart } from "../../transcript/tool-calls/kernel-cell/KernelCellPart.tsx";
import { ToolRow } from "../../transcript/tool-calls/ToolRow.tsx";
import { toolState } from "../../transcript/tool-calls/tool-state.ts";

type ToolActivityProps = { tools: ToolCallPart[]; runningOnly?: boolean };

export function ToolActivity({ tools, runningOnly }: ToolActivityProps) {
  const context = useContext(PresentationContext);
  const Row = runningOnly ? RunningRow : ToolRow;
  if (!context) return null;
  // These scrollers own their folds. Anchoring to a popup would stop transcript following.
  return <PresentationContext.Provider value={{ ...context, preserveDisclosure: () => {} }}>
    <ImageViewerProvider identity={`${context.sessionId}:${context.streamId}:${context.presentationRevision}`}>
      <Stack key={context.sessionId} gap={0}>
        {tools.map((part) => part.toolName === "kernel_code"
          ? <KernelCellPart key={part.toolCallId} {...part} activity={part} Row={Row} />
          : <Row key={part.toolCallId} {...part} activity={part} />)}
      </Stack>
    </ImageViewerProvider>
  </PresentationContext.Provider>;
}

function RunningRow(props: ToolRowProps) {
  return toolState(props, props.kernelCell) === "running" && !props.kernelCell?.waitingForAsk ? <ToolRow {...props} /> : null;
}
