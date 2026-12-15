import { t } from "../../../i18n/assemble-i18n.ts";
import { safeText } from "../../../workbench/payloads/safe-text.js";
import { TOOL_TITLES } from "./tool-call-constants.ts";
export function toolTitle(toolName: string): string {
  const key = TOOL_TITLES.get(toolName);
  return key ? t(key) : safeText(toolName) || t("toolCalls.title.fallback");
}
