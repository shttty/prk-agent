import { t } from "../../../i18n/assemble-i18n.ts";
export function labelForTarget(target: { label: string } | undefined): string {
  return target?.label.trim() || t("sidebar.labelForTarget.unnamed");
}
