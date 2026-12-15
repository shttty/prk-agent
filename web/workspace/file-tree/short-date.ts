import { t } from "../../i18n/assemble-i18n.ts";
import { fullDate } from "./full-date.ts";

/** List date: `今天 HH:MM` today, `MM-DD` this year, `YYYY-MM-DD` before. */
export function shortDate(ms: number, now: Date): string {
  const full = fullDate(ms);
  const today = fullDate(now.getTime());
  if (full.slice(0, 10) === today.slice(0, 10)) return t("fileTree.date.today", { time: full.slice(11) });
  return full.slice(0, 4) === today.slice(0, 4) ? full.slice(5, 10) : full.slice(0, 10);
}
