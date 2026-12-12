import { useContext } from "react";
import type { ComponentType } from "react";
import { useWorkbench } from "../../../../workbench/subscription/use-workbench.ts";
import { PresentationContext } from "../../presentation-context.ts";
import type { ToolRowProps } from "../tool-row-types.ts";
import { kernelCellPresentation } from "./kernel-cell-presentation.ts";
import { kernelCellSelectors } from "./kernel-cell-selectors.ts";

export function KernelCellPart({ Row, ...props }: ToolRowProps & { Row: ComponentType<ToolRowProps> }) {
  const context = useContext(PresentationContext);
  const sessionId = context?.sessionId;
  const select = kernelCellSelectors(sessionId, props.toolCallId);
  const delivery = useWorkbench(select.delivery);
  const active = useWorkbench(select.active);
  const checkpoint = useWorkbench((state) => select.event(state, "checkpoint", delivery ?? active));
  const finished = useWorkbench((state) => select.event(state, "finished", delivery ?? active));
  const cell = kernelCellPresentation({ sessionId, toolCallId: props.toolCallId, delivery, active, checkpoint, finished });
  return <Row {...props} kernelCell={cell} />;
}
