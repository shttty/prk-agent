import { t } from "../../../i18n/assemble-i18n.ts";
import { safeText } from "../../../workbench/payloads/safe-text.js";
export const MAX_DISPLAY_CHARS = 18_000;

export function trimDisplay(value: unknown): string {
  const text = safeText(value);
  return text.length > MAX_DISPLAY_CHARS ? t("chat.display.truncated", { text: text.slice(0, MAX_DISPLAY_CHARS) }) : text;
}
