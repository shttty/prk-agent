import { IconAffiliate, IconAlertTriangle, IconDeviceDesktop, IconFolder, IconInbox, IconServer2, IconServerOff } from "@tabler/icons-react";
import type { GroupKind } from "./grouping/group-kind.ts";

const ICONS = { main: IconAffiliate, ungrouped: IconInbox, project: IconFolder, local: IconDeviceDesktop, remote: IconServer2, missing: IconServerOff, unknown: IconAlertTriangle };

export const GROUP_KIND_LABELS = { main: "sidebar.groupIcon.main", ungrouped: "sidebar.groupIcon.ungrouped", project: "sidebar.groupIcon.project", local: "sidebar.groupIcon.local", remote: "sidebar.groupIcon.remote", missing: "sidebar.groupIcon.missing", unknown: "sidebar.groupIcon.unknown" } as const satisfies Record<GroupKind, string>;

type GroupIconProps = { kind: GroupKind; size?: number };

/** The icon that says what a heading (or a row's group tag) stands for. */
export function GroupIcon({ kind, size = 15 }: GroupIconProps) {
  const Icon = ICONS[kind];
  return <Icon className="management-group-icon" data-group-icon={kind} size={size} stroke={1.75} aria-hidden="true" />;
}
