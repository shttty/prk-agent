import { stripAnsi } from "../../ansi/strip-ansi.ts";
import { contentText } from "../../conversation/content-text.ts";
import { isPayload, type Payload } from "../../payload/is-payload.ts";
import { firstLine } from "../../tool-text/first-line.ts";
import type { KernelCellView } from "./kernel-cell/kernel-cell-presentation.ts";
import type { toolState } from "./tool-state.ts";

/** Only evidence already attached to this call. A trace identifies an observation, not a current source line. */
export function toolObservation(state: ReturnType<typeof toolState>, name: string, result: Payload | undefined,
  partial: string, cell: KernelCellView | null | undefined) {
  if (state === "running") {
    const step = cell?.checkpoint?.step;
    const output = stripAnsi((cell?.progress ?? cell?.output ?? partial).slice(-512)).trimEnd();
    const latest = output.split(/[\r\n]/).at(-1);
    return [step ? `提醒 ${step}` : "", firstLine(latest)].filter(Boolean).join(" · ");
  }
  const details = isPayload(result?.details) ? result.details : undefined;
  if (state === "error" || state === "unknown" || state === "interrupted") {
    const reason = firstLine(stripAnsi(cell ? cell.reason : details?.reason || result?.errorMessage || result?.error));
    if (reason) return reason;
    const text = stripAnsi(cell?.output ?? contentText(result));
    // The output may start with stdout and end with location and memory footers.
    const exception = name === "kernel_code" && text.split("\n").findLast((line) => /^[\w.]*(?:Error|Exception):/.test(line));
    return firstLine(exception || text || cell?.notice);
  }
  if (name !== "kernel_code" || state !== "done") return "";
  const trace = Array.isArray(details?.traces) ? details.traces.at(-1) : undefined;
  const callback = Array.isArray(details?.callbacks) ? details.callbacks.at(-1) : undefined;
  const operation = isPayload(trace) ? firstLine(trace.operation ?? trace.event) : "";
  const called = cell?.lastCallback || (isPayload(callback) ? firstLine(callback.name) : "");
  return [operation && `最近操作：${operation}`, called && `最近回调：${called}`].filter(Boolean).join(" · ");
}
