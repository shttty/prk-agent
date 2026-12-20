import { Text, Group, Stack } from "@mantine/core";
import { IconActivity } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import { useWorkbench } from "../../workbench/subscription/use-workbench.ts";
import { machineFacts } from "../../monitor/readings/machine-facts.ts";
import { sampleAgeSeconds } from "../../monitor/readings/sample-age-seconds.ts";
import { ActivityPopover } from "./ActivityPopover.tsx";

export function HostActivity() {
  const { t } = useTranslation();
  const row = useWorkbench((state) => state.selectedSessionId ? state.sessions.get(state.selectedSessionId) : undefined);
  const name = useWorkbench((state) => state.targets.find(({ id }) => id === row?.target)?.label || row?.target);
  if (!name) return null;
  const monitor = row?.monitor;
  const facts = machineFacts(monitor?.machine);
  return <ActivityPopover name="host" label={`${t("monitor.machine.label")} ${name}`} trigger={<><IconActivity size={16} /><Text span truncate fz={13}>{name}</Text></>}>
    {() => {
      const age = sampleAgeSeconds(monitor, monitor?.machine, Date.now());
      return <Stack gap="xs">
        <Text size="sm" fw={600}>{name}</Text>
        {facts.length ? facts.map(([label, value]) => <Group key={label} justify="space-between" fz="sm"><span>{label}</span><span>{value === null ? "—" : `${value}%`}</span></Group>) : <Text size="sm">{t("monitor.machine.empty")}</Text>}
        {age !== null && <Text size="xs" c="dimmed">{t("monitor.machine.age", { count: age })}</Text>}
      </Stack>;
    }}
  </ActivityPopover>;
}
