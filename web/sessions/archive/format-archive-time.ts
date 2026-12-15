import { activeLanguage } from "../../i18n/language-preference.ts";
export function formatArchiveTime(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleString(activeLanguage, { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" });
}
