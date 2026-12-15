import { activeLanguage } from "../../i18n/language-preference.ts";
import { t } from "../../i18n/assemble-i18n.ts";
const format = new Intl.DateTimeFormat(activeLanguage, { month: "numeric", day: "numeric" });

export function projectCreatedTitle(created: string | undefined): string | undefined {
  if (!created) return undefined;
  const date = new Date(created);
  return Number.isFinite(date.getTime()) ? t("sidebar.projectCreatedTitle.created", { date: format.format(date) }) : undefined;
}
