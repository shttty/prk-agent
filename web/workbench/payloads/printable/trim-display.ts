import { t } from "../../../i18n/assemble-i18n.ts";
export function trimDisplay(value: string | undefined): string {
  const text = value ?? "";
  return text.length > 18_000 ? t("payloads.display.trimmed", { text: text.slice(0, 18_000) }) : text;
}
