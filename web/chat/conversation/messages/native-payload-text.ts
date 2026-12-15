import { t } from "../../../i18n/assemble-i18n.ts";
import { isPayload } from "../../payload/is-payload.ts";
import { safeText } from "../../../workbench/payloads/safe-text.js";
import { trimDisplay } from "./trim-display.ts";
export function nativePayloadText(action: string, data: unknown, status: string): string {
  if (!isPayload(data)) return "";
  if (action === "compact") return status === "completed" && Number.isFinite(data.tokensBefore) ? t("chat.native.tokens", { total: safeText(data.tokensBefore) }) : "";
  if (!["session", "changelog", "hotkeys", "settings", "help"].includes(action)) return "";
  if (action === "changelog") return trimDisplay([safeText(data.version) ? t("chat.native.version", { version: safeText(data.version) }) : "", safeText(data.changelog)].filter(Boolean).join("\n\n"));
  if (action === "hotkeys") {
    const actions = Array.isArray(data.actions) ? data.actions.map(safeText).filter(Boolean) : [];
    const prefixes = Array.isArray(data.prefixes) ? data.prefixes.map(safeText).filter(Boolean) : [];
    return trimDisplay([actions.length ? t("chat.native.actions", { list: actions.join(t("chat.native.separator")) }) : "", prefixes.length ? t("chat.native.prefixes", { list: prefixes.join(t("chat.native.separator")) }) : ""].filter(Boolean).join("\n"));
  }
  try { return trimDisplay(JSON.stringify(data, null, 2)); } catch { return t("chat.native.failed"); }
}
