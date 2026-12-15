import { operationError } from "../../workbench/payloads/operation-error.ts";
import { t } from "../../i18n/assemble-i18n.ts";
import { safeText } from "../../workbench/payloads/safe-text.js";
import type { OperationCompletion } from "../../../src/gateway/wire/web-types.ts";
/**
 * Outcome of the most recent operation when it did not complete normally. SDK user
 * messages carry no request identity, so the outcome sits at the end of the
 * transcript (where that operation ended) instead of being pinned to a guessed message.
 */
export function lastOperationOutcome({ operation, recentOperations }: { operation?: unknown; recentOperations?: readonly OperationCompletion[] }, busy: boolean): { status: string; text: string } | null {
  if (busy || operation) return null;
  const last = recentOperations?.at(-1);
  if (!last || last.status === "completed") return null;
  const status = safeText(last.status);
  const text = status === "cancelled" || status === "canceled" ? t("transcript.operation.stopped")
    : status === "unknown" ? last.error ? t("transcript.operation.unknownReason", { reason: operationError(last.error) }) : t("transcript.operation.unknown")
    : last.kind === "compact" ? last.error ? t("transcript.operation.compactReason", { reason: operationError(last.error) }) : t("transcript.operation.compact")
      : operationError(last.error) || t("transcript.operation.failed");
  return { status, text };
}
