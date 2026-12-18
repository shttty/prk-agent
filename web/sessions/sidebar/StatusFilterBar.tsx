import { useTranslation } from "react-i18next";
import { IconChecks } from "@tabler/icons-react";
import { ActionIcon, Badge, Flex, Text, Tooltip, UnstyledButton } from "@mantine/core";
import StatusDot from "../../design-system/status-dot/StatusDot.tsx";
import type { FoldCount } from "./grouping/fold-counts.ts";
import type { StatusFilter } from "./grouping/matches-status-filter.ts";

type StatusFilterBarProps = {
  unread: number;
  onMarkAllRead: () => void;
  counts: readonly FoldCount[];
  active: StatusFilter | null;
  onChange: (bucket: StatusFilter | null) => void;
  hidden?: boolean;
};

/** Inline status summary and filter pills beside search. */
export function StatusFilterBar({ unread, onMarkAllRead, counts, active, onChange, hidden = false }: StatusFilterBarProps) {
  const { t } = useTranslation();
  const filters = unread ? [...counts, { key: "unread", label: t("sidebar.statusFilterBar.unread"), count: unread } as const] : counts;
  return <Flex align="center" gap={2} flex="none" className="management-triage-bar" role="toolbar" aria-label={t("sidebar.statusFilterBar.label")} data-status-filter={active ?? ""} data-has-filter={active ? "true" : undefined}>
    {filters.map((filter) => {
      const { key, label, count } = filter;
      const selected = active === key;
      const tip = selected ? t("sidebar.statusFilterBar.showAll", { label, count }) : t("sidebar.statusFilterBar.filter", { label, count });
      return <Tooltip key={key} label={tip} openDelay={350}>
        <Flex
          component={UnstyledButton}
          align="center"
          gap={4}
          flex="none"
          className="management-triage-button"
          data-action="filter-status"
          data-status-bucket={key}
          data-count={count}
          data-zero={count === 0 ? "true" : undefined}
          data-active={selected ? "true" : undefined}
          aria-pressed={selected}
          aria-label={tip}
          tabIndex={hidden ? -1 : undefined}
          onClick={() => onChange(selected ? null : key)}
        >
          <Flex component="span" w={10} h={10} align="center" justify="center" flex="none" className="management-triage-dot">
            {filter.key === "unread" ? <Badge circle p={0} size="7px" color="blue" aria-hidden="true" /> : <StatusDot tone={filter.tone} size={7} />}
          </Flex>
          <Text component="span" inherit className="management-triage-count">{count}</Text>
        </Flex>
      </Tooltip>;
    })}
    {unread > 0 && <Tooltip label={t("sidebar.statusFilterBar.markAllRead")} openDelay={350}>
      <ActionIcon variant="subtle" color="gray" size={30} ml={4} flex="none" data-action="mark-all-read"
        aria-label={t("sidebar.statusFilterBar.markAllRead")} tabIndex={hidden ? -1 : undefined} onClick={onMarkAllRead}>
        <IconChecks size={17} />
      </ActionIcon>
    </Tooltip>}
  </Flex>;
}
