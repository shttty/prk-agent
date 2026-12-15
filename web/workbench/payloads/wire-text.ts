import { i18n, t } from "../../i18n/assemble-i18n.ts";
import { isRecord } from "./is-record.ts";
import { safeText } from "./safe-text.ts";

/** HTTP and stream envelopes, direct outcomes, and reason-only notices share one text identity. */
export function wireText(body: unknown, fallback = ""): string {
  if (!isRecord(body)) return fallback;
  const outcome = isRecord(body.error) ? body.error : body;
  const details = isRecord(outcome.details) ? outcome.details : outcome;
  const { reason, cause, count } = details;
  const message = safeText(outcome.message) || safeText(body.message) || safeText(body.error) || fallback;
  if (typeof reason !== "string") return message;
  const key = `wire.${reason}`;
  const options = { count: typeof count === "number" ? count : undefined, nsSeparator: false } as const;
  if (!i18n.exists(key, options)) return message;
  const replace = isRecord(cause) ? { ...details, cause: wireText(cause) } : details;
  return t(key, { ...options, replace, defaultValue: message });
}
