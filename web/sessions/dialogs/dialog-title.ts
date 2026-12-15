import { t } from "../../i18n/assemble-i18n.ts";
import type { DialogRequest } from "./dialog-request-types.ts";

const TITLES = { create: "sessionDialogs.dialogTitle.create", "create-main": "sessionDialogs.dialogTitle.createMain", "create-project": "sessionDialogs.dialogTitle.createProject", project: "sessionDialogs.dialogTitle.project", rename: "sessionDialogs.dialogTitle.rename", "rename-project": "sessionDialogs.dialogTitle.renameProject", derivation: "sessionDialogs.dialogTitle.derivation", archive: "sessionDialogs.dialogTitle.archive", "archive-project": "sessionDialogs.dialogTitle.archiveProject", retarget: "sessionDialogs.dialogTitle.retarget", "switch-cwd": "sessionDialogs.dialogTitle.switchCwd" } as const;

export function dialogTitle(dialog: DialogRequest | null): string {
  if (dialog?.type === "project-memory") return t("sessionDialogs.dialogTitle.memory", { name: dialog.project.name });
  if (dialog?.type === "project-defaults") return t("sessionDialogs.dialogTitle.defaults", { name: dialog.project.name });
  return dialog ? t(TITLES[dialog.type]) : t("sessionDialogs.dialogTitle.fallback");
}
