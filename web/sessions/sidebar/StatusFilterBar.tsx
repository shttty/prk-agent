import { useTranslation } from "react-i18next";
import { Flex, Text, Tooltip, UnstyledButton } from "@mantine/core";
import StatusDot from "../../design-system/status-dot/StatusDot.tsx";
import type { FoldCount } from "./grouping/fold-counts.ts";
import type { StatusBucket } from "./grouping/status-bucket.ts";

type StatusFilterBarProps = {
  counts: readonly FoldCount[];
  active: StatusBucket | null;
  onChange: (bucket: StatusBucket | null) => void;
  hidden?: boolean;
};

/** Inline status summary and filter pills beside search: waiting, stopped on an error, and running. */
export function StatusFilterBar({ counts, active, onChange, hidden = false }: StatusFilterBarProps) {
  const { t } = useTranslation();
  return <Flex align="center" gap={2} flex="none" className="management-triage-bar" role="toolbar" aria-label={t("sidebar.statusFilterBar.label")} data-status-filter={active ?? ""} data-has-filter={active ? "true" : undefined}>
    {counts.map(({ key, label, tone, count }) => {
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
            <StatusDot tone={tone} size={7} />
          </Flex>
          <Text component="span" inherit className="management-triage-count">{count}</Text>
        </Flex>
      </Tooltip>;
    })}
  </Flex>;
}
