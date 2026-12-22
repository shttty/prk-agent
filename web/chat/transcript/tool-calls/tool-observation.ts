import { t } from "../../../i18n/assemble-i18n.ts";
import { stripAnsi } from "../../ansi/strip-ansi.ts";
import { contentText } from "../../conversation/content-text.ts";
import type { Payload } from "../../payload/is-payload.ts";
import { firstLine } from "../../tool-text/first-line.ts";
import type { KernelCellView } from "./kernel-cell/kernel-cell-presentation.ts";
import type { toolState } from "./tool-state.ts";
import { toolFailureReason } from "./tool-failure-reason.ts";

/** Only evidence already attached to this call: live progress or the failure. A finished call adds nothing. */
export function toolObservation(state: ReturnType<typeof toolState>, result: Payload | undefined,
  partial: string, cell: KernelCellView | null | undefined, display?: string) {
  if (state === "running") {
    const step = cell?.checkpoint?.step;
    const output = stripAnsi((cell?.progress ?? cell?.output ?? partial).slice(-512)).trimEnd();
    const latest = output.split(/[\r\n]/).at(-1);
    return [step ? t("toolCalls.observation.reminder", { step }) : "", firstLine(latest)].filter(Boolean).join(t("toolCalls.observation.progressSeparator"));
  }
  if (state === "error" || state === "unknown" || state === "interrupted") {
    const reason = firstLine(cell ? stripAnsi(cell.reason) : toolFailureReason(result));
    if (reason) return reason;
    const text = stripAnsi(cell?.output ?? display ?? contentText(result));
    const tail = state === "error" && (display !== undefined || cell?.originalOutput !== undefined);
    const preview = firstLine(tail ? text.trimEnd().split(/[\r\n]/).at(-1) : text);
    return preview ? t("toolCalls.observation.output", { preview }) : firstLine(cell?.notice);
  }
  return "";
}
