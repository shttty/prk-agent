import { useTranslation } from "react-i18next";
import { Badge, Flex, VisuallyHidden } from "@mantine/core";
import { IconMessageCircle } from "@tabler/icons-react";
import StatusDot from "../../design-system/status-dot/StatusDot.tsx";
import { MonitorMarks } from "../../monitor/button/MonitorMarks.tsx";
import type { SessionRow } from "../../workbench/store/store-types.ts";
import type { RowState } from "./labels/row-state.ts";
import { PlaceTag } from "./PlaceTag.tsx";
import type { TargetMap } from "./sidebar-types.ts";
import { labelForTarget } from "./labels/label-for-target.ts";

type SessionRowMarksProps = { sessionRow: SessionRow; targets: TargetMap; projectView: boolean; entryLabels: string; stateBelow: RowState | null };

/** What a row shows after its title, only when there is something to say: a pending owner, the state of folded children
 * above the row's own, kernel alerts and changed lines, a bound entry, and (projects view) an instance other than the
 * Gateway's own machine. */
export function SessionRowMarks({ sessionRow, targets, projectView, entryLabels, stateBelow }: SessionRowMarksProps) {
  const { t } = useTranslation();
  const pendingOwner = sessionRow.derivation?.pendingOwner ?? "";
  const target = targets.get(sessionRow.target ?? "");
  const remote = projectView && !target?.local;
  return <Flex component="span" align="center" gap={7} miw={0} ml="auto" pl={8} flex="0 1 auto" className="management-session-aside">
    {sessionRow.asking && !sessionRow.blocked && <Badge component="span" variant="light" color="gray" c="var(--pi-warn)" size="xs" radius="sm">{t("sidebar.sessionRowMarks.asking")}</Badge>}
    {pendingOwner ? <Badge component="span" variant="light" color="gray" size="xs" tt="none" radius="sm" className="management-session-pending" data-pending-owner={pendingOwner}>{t("sidebar.sessionRowMarks.pending")}</Badge> : null}
    {stateBelow && <span data-descendant-state={stateBelow.key} role="img" aria-label={t("sidebar.sessionRowMarks.childLabel", { label: stateBelow.label })} title={t("sidebar.sessionRowMarks.childTitle", { label: stateBelow.label })}><StatusDot tone={stateBelow.tone} size={6} /></span>}
    <MonitorMarks sessionRow={sessionRow} />
    {entryLabels && <Flex component="span" align="center" flex="none" className="management-session-entry" data-session-entry-labels="" title={t("sidebar.sessionRowMarks.entries", { entryLabels })}>
      <IconMessageCircle size={13} stroke={1.75} aria-hidden="true" /><VisuallyHidden>{entryLabels}</VisuallyHidden>
    </Flex>}
    {remote && <PlaceTag kind={target ? "remote" : "missing"} name={target ? labelForTarget(target) : t("sidebar.sessionRowMarks.deleted")} maw={84} />}
  </Flex>;
}
