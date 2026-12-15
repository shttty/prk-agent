import { t } from "../../i18n/assemble-i18n.ts";

// Target connection, interpreter and browse failures, told by `code` and `details.reason` (never by the message).
const REASONS = new Map(Object.entries({
  "python-version": "instances.error.pythonVersion",
  "python-executable": "instances.error.executable",
  connection: "instances.error.connection",
  deployment: "instances.error.deployment",
  timeout: "instances.error.timeout",
  "missing-target": "instances.error.referenceMissingTarget",
  "invalid-path": "instances.error.referenceInvalidPath",
  "not-directory": "instances.error.referenceNotDirectory",
  "not-found": "instances.error.referenceNotFound",
  "forbidden": "instances.error.referenceForbidden",
  "unreachable": "instances.error.referenceUnreachable",
} as const));
const CODES = new Map(Object.entries({ TARGET_UNREACHABLE: "instances.error.unreachable", BUSY: "instances.error.busy", INVALID_REQUEST: "instances.error.invalid", NOT_FOUND: "instances.error.missing" } as const));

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
  const head = t(REASONS.get(reasonText) ?? CODES.get(codeText) ?? "instances.error.fallback");
  const detail = cause instanceof Error ? cause.message.trim() : "";
  return { code: codeText, reason: reasonText, text: detail ? t("instances.error.detail", { head, detail }) : t("instances.error.headline", { head }) };
}
