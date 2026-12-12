import type { WorkbenchState } from "../../../../workbench/store/store-types.ts";
import { transcriptSnapshot } from "../../../../workbench/subscription/transcript-snapshot.ts";
import { selectKernelEvent } from "./select-kernel-event.ts";

/** Rows subscribe to the individual references; the group subscribes only to their combined status. */
export function kernelCellSelectors(sessionId: string | null | undefined, toolCallId: string) {
  const snapshot = (state: WorkbenchState) => {
    const current = transcriptSnapshot(state);
    return current?.sessionId === sessionId ? current : undefined;
  };
  const delivery = (state: WorkbenchState) => snapshot(state)?.kernelCells?.find((cell) => cell.toolCallId === toolCallId);
  const active = (state: WorkbenchState) => snapshot(state)?.kernel?.activeCells.find((cell) => cell.toolCallId === toolCallId);
  const event = (state: WorkbenchState, kind: "checkpoint" | "finished", identity: object | undefined) =>
    sessionId ? selectKernelEvent(snapshot(state)?.messages, sessionId, toolCallId, kind, identity) : undefined;
  return { delivery, active, event };
}
