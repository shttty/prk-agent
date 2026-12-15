import { t } from "../../../i18n/assemble-i18n.ts";
import type { ReferenceFailure } from "../store-types.ts";

const REFERENCE_ERROR_KEYS: Record<string, "references.error.missingTarget" | "references.error.invalidPath" | "references.error.notDirectory" | "references.error.notFound" | "references.error.forbidden" | "references.error.unreachable"> = {
  "missing-target": "references.error.missingTarget",
  "invalid-path": "references.error.invalidPath",
  "not-directory": "references.error.notDirectory",
  "not-found": "references.error.notFound",
  forbidden: "references.error.forbidden",
  unreachable: "references.error.unreachable",
};

export function referenceError(reason: string, message = ""): ReferenceFailure {
  const key = REFERENCE_ERROR_KEYS[reason];
  return { reason: reason || "failed", text: (key && t(key)) || message || t("references.error.failed") };
}
