import { Flex } from "@mantine/core";
import StatusDot from "../../design-system/status-dot/StatusDot.tsx";
import type { SidebarItem } from "./sidebar-types.ts";
import { foldCounts } from "./grouping/fold-counts.ts";

type FoldSummaryProps = { items: readonly SidebarItem[] };

/** What a folded group shows beside its name: a dot and count for sessions stopped on an error, waiting or running; just the number of sessions when none does. */
export function FoldSummary({ items }: FoldSummaryProps) {
  const counts = foldCounts(items);
  return <Flex component="span" align="center" gap={8} ml="auto" pl={8} flex="none" className="management-fold-summary" data-session-count={items.length}>
    {counts.length ? counts.map(({ key, label, tone, count }) => <Flex component="span" key={key} align="center" gap={3} data-descendant-state={key} title={`${label} ${count} 个`}>
      <StatusDot tone={tone} size={6} />{count}
    </Flex>) : <span title={`${items.length} 个会话`}>{items.length}</span>}
  </Flex>;
}
