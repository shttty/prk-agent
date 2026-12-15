import { t } from "../../../i18n/assemble-i18n.ts";
import { isRecord } from "../../payloads/is-record.ts";
import { safeText } from "../../payloads/safe-text.ts";

const REASONS = new Map(Object.entries({
  "theme-not-object": "errors.themeNotObject.message",
  "theme-unknown-field": "errors.themeUnknownField.message",
  "theme-name-required": "errors.themeNameRequired.message",
  "theme-mode-invalid": "errors.themeModeInvalid.message",
  "theme-tokens-invalid": "errors.themeTokensInvalid.message",
  "theme-unknown-token": "errors.themeUnknownToken.message",
  "theme-color-invalid": "errors.themeColorInvalid.message",
  "theme-builtin": "errors.themeBuiltin.message",
  "theme-id-invalid": "errors.themeIdInvalid.message",
  "thinking-level-unsupported": "errors.thinkingLevelUnsupported.message",
  "default-model-unavailable": "errors.defaultModelUnavailable.message",
  "model-fallback-unavailable": "errors.modelFallbackUnavailable.message",
  "terminal-queue-full": "errors.terminalQueueFull.message",
  "terminal-not-connected": "errors.terminalNotConnected.message",
  "terminal-not-controllable": "errors.terminalNotControllable.message",
  "terminal-taken": "errors.terminalTaken.message",
  "terminal-not-controller": "errors.terminalNotController.message",
  "terminal-unsubscribed": "errors.terminalUnsubscribed.message",
  "terminal-read-only": "errors.terminalReadOnly.message",
  "shell-exec": "errors.shellExec.message",
} as const));

export function errorMessage(body: unknown, status?: number): string {
  if (isRecord(body)) {
    const failure = isRecord(body.error) ? body.error : body;
    const details = failure.details;
    if (isRecord(details)) {
      const text = localizedFailure(failure.code, details);
      if (text) return details.recoveryPrefix ? `${safeText(details.recoveryPrefix)} ${text}` : text;
    }
    const text = safeText(failure.message) || safeText(body.message) || safeText(body.error);
    if (text) return text;
  }
  return status === undefined ? "" : t("requests.error.http", { status });
}

function localizedFailure(code: unknown, details: Record<string, unknown>): string {
  const { target, host, reason } = details;
  if (code === "TARGET_UNREACHABLE" && typeof target === "string") {
    return typeof host === "string" ? t("instances.unreachable.host", { target, host }) : t("instances.unreachable.target", { target });
  }
  const key = typeof reason === "string" && REASONS.get(reason);
  return key ? t(key, {
    field: safeText(details.field), key: safeText(details.key), model: safeText(details.model),
    thinkingLevel: safeText(details.thinkingLevel), previousModel: safeText(details.previousModel),
    shell: safeText(details.shell), error: safeText(details.error),
  }) : "";
}
