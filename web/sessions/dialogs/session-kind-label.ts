import { t } from "../../i18n/assemble-i18n.ts";
export function sessionKindLabel(node: { lifecycle?: string }): string {
  return node.lifecycle === "temporary" ? t("sessionDialogs.sessionKindLabel.temporary") : "";
}
