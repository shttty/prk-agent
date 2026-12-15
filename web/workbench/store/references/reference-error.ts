import { t } from "../../../i18n/assemble-i18n.ts";
import type { ReferenceFailure } from "../store-types.ts";

export const REFERENCE_ERROR_TEXT: Record<string, string> = {
  get "missing-target"() { return t("references.error.missingTarget"); },
  get "invalid-path"() { return t("references.error.invalidPath"); },
  get "not-directory"() { return t("references.error.notDirectory"); },
  get "not-found"() { return t("references.error.notFound"); },
  get forbidden() { return t("references.error.forbidden"); },
  get unreachable() { return t("references.error.unreachable"); },
};

export function referenceError(reason: string, message = ""): ReferenceFailure {
  return { reason: reason || "failed", text: REFERENCE_ERROR_TEXT[reason] || message || t("references.error.failed") };
}
