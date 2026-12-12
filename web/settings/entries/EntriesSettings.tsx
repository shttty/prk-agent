import { Stack, Text } from "@mantine/core";
import { useWorkbench } from "../../workbench/subscription/use-workbench.ts";
import type { WorkbenchActions } from "../../sessions/workbench-actions-types.ts";
import { EntryRenameRow } from "./EntryRenameRow.tsx";

type EntriesSettingsProps = { api: WorkbenchActions["api"] };

export function EntriesSettings({ api }: EntriesSettingsProps) {
  const entries = useWorkbench((state) => state.entries);
  const sessions = useWorkbench((state) => state.sessions);
  return <Stack gap="lg">
    {entries.length === 0 && <Text size="sm" c="dimmed">暂无消息入口。连接聊天桥后会自动出现。</Text>}
    {entries.map((entry) => <EntryRenameRow key={entry.entryId} entry={entry} sessionName={entry.sessionId ? sessions.get(entry.sessionId)?.label : undefined} api={api} />)}
  </Stack>;
}
