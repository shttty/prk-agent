import { t } from "../../i18n/assemble-i18n.ts";
import { isTargetMismatch } from "../file-store/target-mismatch.ts";
import { TARGET_MISMATCH_NOTICE } from "../file-store/target-mismatch.ts";
import type { ApiFailure } from "../file-store/file-store-types.ts";

export const failure = (error: ApiFailure) => (isTargetMismatch(error) ? t(TARGET_MISMATCH_NOTICE)
  : error.code === "CONFLICT" ? t("fileTree.failure.conflict")
  : error.code === "TOO_LARGE" || error.status === 413 ? t("fileTree.failure.tooLarge")
    : error.code === "NOT_FOUND" ? t("fileTree.failure.missing") : error.message || t("fileTree.failure.fallback"));
