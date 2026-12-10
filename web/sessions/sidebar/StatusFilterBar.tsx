import { Flex, Text, Tooltip, UnstyledButton } from "@mantine/core";
import { IconX } from "@tabler/icons-react";
import StatusDot from "../../design-system/status-dot/StatusDot.tsx";
import type { FoldCount } from "./grouping/fold-counts.ts";
import type { StatusBucket } from "./grouping/status-bucket.ts";

type StatusFilterBarProps = {
  counts: readonly FoldCount[];
  active: StatusBucket | null;
  onChange: (bucket: StatusBucket | null) => void;
};

/** Always-present single-row status summary and filter bar under search: waiting, stopped on an error, and running. */
export function StatusFilterBar({ counts, active, onChange }: StatusFilterBarProps) {
  return <Flex align="center" gap={4} px={8} flex="none" className="management-triage-bar" role="toolbar" aria-label="按状态筛选会话" data-status-filter={active ?? ""}>
    {counts.map(({ key, label, tone, count }) => {
      const selected = active === key;
      const tip = selected ? `${label} ${count} 个（点击显示全部）` : `${label} ${count} 个（点击筛选）`;
      return <Tooltip key={key} label={tip} openDelay={350}>
        <Flex
          component={UnstyledButton}
          align="center"
          gap={5}
          flex="none"
          className="management-triage-button"
          data-action="filter-status"
          data-status-bucket={key}
          data-count={count}
          data-zero={count === 0 ? "true" : undefined}
          data-active={selected ? "true" : undefined}
          aria-pressed={selected}
          aria-label={tip}
          onClick={() => onChange(selected ? null : key)}
        >
          <Flex component="span" w={11} h={11} align="center" justify="center" flex="none" className="management-triage-dot">
            <StatusDot tone={tone} size={7} />
          </Flex>
          <Text component="span" inherit className="management-triage-count">{count}</Text>
        </Flex>
      </Tooltip>;
    })}
    {active !== null && (
      <Flex
        component={UnstyledButton}
        align="center"
        gap={3}
        ml="auto"
        flex="none"
        className="management-triage-clear"
        data-action="clear-status-filter"
        aria-label="清除状态筛选"
        onClick={() => onChange(null)}
      >
        <IconX size={12} stroke={2} aria-hidden="true" />
        <span>清除</span>
      </Flex>
    )}
  </Flex>;
}
