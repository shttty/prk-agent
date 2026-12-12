import { isPayload } from "../../payload/is-payload.ts";
import type { ToolRowProps } from "./tool-row-types.ts";
import type { KernelCellView } from "./kernel-cell/kernel-cell-presentation.ts";
import type { TOOL_STATE_ICONS } from "./tool-call-constants.ts";

/** A yielded tool result only acknowledges the handoff. The cell owns the outcome. */
export function toolState({ toolName, toolCallId, result, artifact, metadata, isError }: ToolRowProps,
  cell?: KernelCellView | null): keyof typeof TOOL_STATE_ICONS {
  if (cell) return cell.status === "ok" ? "done" : cell.status === "aborted" ? "interrupted" : cell.status;
  const body = isPayload(result?.result) ? result.result : result;
  const details = isPayload(body?.details) ? body.details : undefined;
  const outcome = details?.outcome ?? body?.outcome;
  if (details?.interrupted === true || (toolName === "kernel_code" && outcome === "aborted")) return "interrupted";
  if (artifact?.unknown || metadata?.outcome === "unknown" || outcome === "unknown") return "unknown";
  if (isError || (toolName === "kernel_code" && outcome === "error")) return "error";
  if (toolName === "kernel_code" && !outcome && details?.kernelId && details.toolCallId === toolCallId) return "pending";
  if (result !== undefined) return "done";
  return artifact?.running ? "running" : "pending";
}
