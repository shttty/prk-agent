import { IconAffiliate, IconAlertTriangle, IconDeviceDesktop, IconFolder, IconInbox, IconServer2, IconServerOff } from "@tabler/icons-react";
import type { GroupKind } from "./grouping/group-kind.ts";

const ICONS = { main: IconAffiliate, ungrouped: IconInbox, project: IconFolder, local: IconDeviceDesktop, remote: IconServer2, missing: IconServerOff, unknown: IconAlertTriangle };

export const GROUP_KIND_LABELS: Record<GroupKind, string> = { main: "main：常驻主会话", ungrouped: "未归类的会话", project: "项目", local: "本机实例", remote: "远端实例", missing: "已删除的实例", unknown: "位置未知" };

type GroupIconProps = { kind: GroupKind; size?: number };

/** The icon that says what a heading (or a row's group tag) stands for. */
export function GroupIcon({ kind, size = 15 }: GroupIconProps) {
  const Icon = ICONS[kind];
  return <Icon className="management-group-icon" data-group-icon={kind} size={size} stroke={1.75} aria-hidden="true" />;
}
