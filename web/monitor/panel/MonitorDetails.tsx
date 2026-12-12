import type { ReactElement, ReactNode } from "react";
import { Flex, HoverCard, Stack, Text } from "@mantine/core";

type MonitorDetailsProps = {
  children: ReactElement;
  heading: string;
  rows: [string, ReactNode][];
  touch?: boolean;
};

/** Only passive rows opt in to touch: a tap on a button still folds or navigates immediately. */
export function MonitorDetails({ children, heading, rows, touch = false }: MonitorDetailsProps) {
  return <HoverCard role="tooltip" interactive events={{ touch }} openDelay={700} position="left"
    width="min(var(--pi-monitor-w), calc(100vw - 24px))" radius="var(--pi-radius)" shadow="var(--pi-shadow-overlay)"
    middlewares={{ flip: { fallbackAxisSideDirection: "start", fallbackStrategy: "bestFit" } }}>
    <HoverCard.Target>{children}</HoverCard.Target>
    <HoverCard.Dropdown className="pi-monitor-details" p={12} mah="42dvh" bg="var(--pi-surface)" c="var(--pi-ink)">
      <Text size="sm" fw={700} mb={8}>{heading}</Text>
      <Stack component="dl" m={0} gap={5}>
        {rows.map(([label, value]) => value == null || value === "" ? null : (
          <Flex key={label} align="baseline" gap={12} justify="space-between">
            <Text component="dt" size="xs" flex="none" c="var(--pi-muted)">{label}</Text>
            <Text component="dd" size="xs" m={0} miw={0}>{value}</Text>
          </Flex>
        ))}
      </Stack>
    </HoverCard.Dropdown>
  </HoverCard>;
}
