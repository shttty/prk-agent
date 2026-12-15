import { t } from "../../i18n/assemble-i18n.ts";
import wire from "../../i18n/locales/zh-CN/wire.ts";
import { hasResourceKey } from "../../i18n/has-resource-key.ts";
import { isRecord } from "./is-record.ts";
import { safeText } from "./safe-text.ts";

/** HTTP and stream envelopes, direct outcomes, and reason-only notices share one text identity. */
export function wireText(body: unknown, fallback = ""): string {
  if (!isRecord(body)) return fallback;
  const outcome = isRecord(body.error) ? body.error : body;
  const details = isRecord(outcome.details) ? outcome.details : outcome;
  const { reason, target, host } = details;
  if (typeof reason !== "string" || !hasResourceKey(wire, reason)) return safeText(outcome.message) || safeText(body.message) || safeText(body.error) || fallback;
  if (typeof target === "string" && (reason === "connection" || reason === "deployment" || reason === "timeout")) {
    return typeof host === "string" ? t("wire.target-host", { target, host }) : t("wire.target", { target });
  }
  if (reason === "kernel-failed" || reason === "wake-failed" || reason === "kernel-rebuild") {
    return t(`wire.${reason}`, { detail: wireText(details.cause, safeText(details.detail)) });
  }
  if (reason === "shake-applied" && typeof details.tokensSaved === "number" && typeof details.count === "number") {
    return t("wire.shake-applied", { count: details.count, tokensSaved: details.tokensSaved.toLocaleString("en-US") });
  }
  if (reason === "model-connection" || reason === "execution" || reason === "model-request") {
    const error = safeText(details.error) || t("wire.unknown-error");
    if (reason === "model-connection") {
      const raw = safeText(details.phase);
      const phase = raw && t("wire.phase-label", { phase: wireText({ reason: `phase-${raw}` }, raw) });
      const detail = [safeText(details.transport), phase].filter(Boolean).join(" ");
      if (detail) return t("wire.model-connection-context", { detail, error });
    }
    return t(`wire.${reason}`, { error });
  }
  return t(`wire.${reason}`, { replace: details, defaultValue: fallback });
}
