import { t } from "../../../i18n/assemble-i18n.ts";
import type { SessionRow } from "../../../workbench/store/store-types.ts";
import type { GroupKind } from "../grouping/group-kind.ts";
import type { TargetMap } from "../sidebar-types.ts";
import { labelForTarget } from "./label-for-target.ts";

/** The group a session sits in for the current view, as a short tag (icon kind and name) for rows shown outside their group. */
export function sessionPlace(row: SessionRow, targets: TargetMap, projectView: boolean): { kind: GroupKind; name: string } {
  if (row.main) return { kind: "main", name: "main" };
  if (projectView) return row.projectId?.trim() ? { kind: "project", name: row.projectName?.trim() || row.projectId } : { kind: "ungrouped", name: t("sidebar.sessionPlace.ungrouped") };
  const target = targets.get(row.target ?? "");
  if (!target) return { kind: "missing", name: t("sidebar.sessionPlace.deleted") };
  return { kind: target.local ? "local" : "remote", name: labelForTarget(target) };
}
