import { t } from "../../i18n/assemble-i18n.ts";
import { formatWorkTime } from "../../chat/transcript/turns/format-work-time.js";

type RunTimes = { startedAt?: number; finishedAt?: number; delivered: boolean };

/** How long a child session has run, from the optional workbench row fields `startedAt` / `finishedAt` (epoch ms;
 * frontend ready, backend pending — docs/wire/sessions.md). Delivered: total time, only when `finishedAt` is there too.
 * Otherwise the time since start. "" when the fields are absent: nothing is shown, no placeholder. */
export function runTime({ startedAt, finishedAt, delivered }: RunTimes, now: number): string {
  if (startedAt === undefined || !Number.isFinite(startedAt)) return "";
  if (delivered) return finishedAt !== undefined && Number.isFinite(finishedAt) && finishedAt >= startedAt ? t("sessionChildren.runTime.elapsed", { duration: formatWorkTime(finishedAt - startedAt) }) : "";
  return t("sessionChildren.runTime.running", { duration: formatWorkTime(Math.max(0, now - startedAt)) });
}
