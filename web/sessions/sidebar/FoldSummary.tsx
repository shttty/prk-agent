import { countUnread } from "./count-unread.ts";
import { useTranslation } from "react-i18next";
import { Badge, Flex } from "@mantine/core";
import StatusDot from "../../design-system/status-dot/StatusDot.tsx";
import type { SidebarItem } from "./sidebar-types.ts";
import { foldCounts } from "./grouping/fold-counts.ts";

type FoldSummaryProps = { items: readonly SidebarItem[] };

/** Unread sessions can also be running, waiting or stopped. Show the total only when there is no signal. */
export function FoldSummary({ items }: FoldSummaryProps) {
  const { t } = useTranslation();
  const counts = foldCounts(items);
  const unread = countUnread(items);
  return <Flex component="span" align="center" gap={8} ml="auto" pl={8} flex="none" className="management-fold-summary" data-session-count={items.length}>
    {unread > 0 && <Badge component="span" color="blue" size="sm" data-unread-count={unread} title={t("sidebar.unread.count", { count: unread })}>{unread}</Badge>}
    {counts.length ? counts.map(({ key, label, tone, count }) => <Flex component="span" key={key} align="center" gap={3} data-descendant-state={key} title={t("sidebar.foldSummary.status", { label, count })}>
      <StatusDot tone={tone} size={6} />{count}
    </Flex>) : !unread && <span title={t("sidebar.foldSummary.sessions", { count: items.length })}>{items.length}</span>}
  </Flex>;
}
