import { t } from "../../../i18n/assemble-i18n.ts";
import type { ReferenceFailure } from "../store-types.ts";
import { wireText } from "../../payloads/wire-text.ts";

export function referenceError(reason: string, message = ""): ReferenceFailure {
  const head = wireText({ reason });
  return { reason: reason || "failed", text: head ? t("instances.error.headline", { head }) : message || t("references.error.failed") };
}
