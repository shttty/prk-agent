import { activeLanguage } from "../../i18n/language-preference.ts";
import { useTranslation } from "react-i18next";
import { Group, Text } from "@mantine/core";
import StatusDot from "../../design-system/status-dot/StatusDot.tsx";
import { useWorkbench } from "../../workbench/subscription/use-workbench.ts";
import type { AskPrompt } from "./ask-types.ts";

const time = new Intl.DateTimeFormat(activeLanguage, { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" });
type AskSourceProps = { prompt: AskPrompt };

export function AskSource({ prompt }: AskSourceProps) {
  const { t } = useTranslation();
  const { kernelId, cellId } = prompt;
  const task = useWorkbench(({ session }) => session.snapshot?.kernel?.activeCells.find((cell) =>
    cell.kernelId === kernelId && cell.cellId === cellId)?.taskName);
  const source = kernelId && cellId ? task || t("ask.source.kernel", { id: cellId.slice(0, 8) }) : t("ask.source.local");
  return <Group gap={6} wrap="nowrap" miw={0} c="dimmed">
    <StatusDot tone="warn" size={6} />
    {prompt.createdAt !== undefined && <Text component="time" size="xs" flex="none" dateTime={new Date(prompt.createdAt).toISOString()}>{time.format(prompt.createdAt)}</Text>}
    <Text span size="xs" truncate="end" miw={0} title={kernelId && cellId ? t("ask.source.title", { source, kernelId, cellId }) : undefined}>{source}</Text>
  </Group>;
}
