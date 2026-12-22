import { i18n, t } from "../../i18n/assemble-i18n.ts";
import { isRecord } from "./is-record.ts";
import { wireText } from "./wire-text.ts";

/** Text for a native result or availability `code`: `unexpected` shows the upstream detail as sent, other codes their
 * Web resource; an unknown code reads as a plain failure. No code gives "". */
export function nativeCodeText(code: unknown, params: unknown): string {
  if (typeof code !== "string") return "";
  const values = isRecord(params) ? params : {};
  if (code === "unexpected" && typeof values.detail === "string" && values.detail) return values.detail;
  const key = `nativeActions.code.${code}`;
  if (i18n.exists(key)) return t(key, { replace: values, defaultValue: t("nativeActions.result.failed") });
  return wireText({ reason: code, ...values }, t("nativeActions.result.failed"));
}
