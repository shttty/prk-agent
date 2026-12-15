import { t } from "../../i18n/assemble-i18n.ts";
import { wireText } from "../../workbench/payloads/wire-text.ts";

/** A failed inspect/browse/save as the editor shows it. */
export type TargetErrorText = { code: string; reason: string; text: string };

// What a request threw is unknown; the Gateway's error carries `code` and `details.reason`.
const field = (value: unknown, key: string): unknown => (typeof value === "object" && value !== null ? Reflect.get(value, key) : undefined);

/** `{code, reason, text}` for a failed inspect/browse/save; the server message rides along as detail. */
export function targetError(cause: unknown): TargetErrorText {
  const code = field(cause, "code");
  const reason = field(field(cause, "details"), "reason");
  const codeText = typeof code === "string" ? code : "";
  const reasonText = typeof reason === "string" ? reason : "";
  const head = wireText({ reason }, wireText({ reason: `instance-${codeText}` }, t("instances.error.fallback")));
  const detail = cause instanceof Error ? cause.message.trim() : "";
  return { code: codeText, reason: reasonText, text: detail && detail !== head ? t("instances.error.detail", { head, detail }) : t("instances.error.headline", { head }) };
}
