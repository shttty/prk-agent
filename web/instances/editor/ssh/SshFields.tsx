import { useEffect, useRef, useState } from "react";
import { Box, Button, Group, SegmentedControl, Stack, Text, Textarea } from "@mantine/core";
import { useClipboard } from "@mantine/hooks";
import { IconCopy } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import { RouteRows } from "./RouteRows.tsx";
import type { SshDraft } from "./use-ssh-draft.ts";

export function SshFields({ draft }: { draft: SshDraft }) {
  const { t } = useTranslation();
  const { rows, advanced, setAdvanced, command, generated, custom, setManual, error, missing } = draft;
  const [confirming, setConfirming] = useState(false);
  const preview = useRef<HTMLPreElement>(null);
  const editor = useRef<HTMLTextAreaElement>(null);
  const clipboard = useClipboard();
  useEffect(() => {
    if (!clipboard.error) return;
    if (editor.current) editor.current.select();
    else if (preview.current) window.getSelection()?.selectAllChildren(preview.current);
  }, [clipboard.error]);
  function replace() {
    setManual(null);
    setAdvanced(true);
    setConfirming(false);
  }
  const copy = <Button size="xs" variant="subtle" data-action="copy-ssh" disabled={!command.trim()}
    leftSection={<IconCopy size={14} />} onClick={() => clipboard.copy(command)}>
    {clipboard.error ? t("instances.ssh.copyFailed") : clipboard.copied ? t("instances.ssh.copied") : t("instances.ssh.copy")}
  </Button>;
  const hint = advanced ? (custom ? t("instances.ssh.manual") : t("instances.ssh.generated"))
    : rows.length === 1 ? t("instances.ssh.direct") : t("instances.ssh.route", { count: rows.length - 1 });
  const problem = error === "host" ? t("instances.ssh.invalidHost") : error === "port" ? t("instances.ssh.invalidPort")
    : error === "length" ? t("instances.ssh.tooLong") : missing ? t("instances.ssh.required") : null;
  function resetFeedback() {
    setConfirming(false);
    clipboard.reset();
  }
  return <Stack gap="xs" miw={0} onChange={resetFeedback}>
    <Group justify="space-between" gap={6}>
      <SegmentedControl id="ssh-mode" size="xs" value={advanced ? "advanced" : "basic"} onChange={(value) => setAdvanced(value === "advanced")}
        data={[{ value: "basic", label: t("instances.ssh.basic") }, { value: "advanced", label: t("instances.ssh.advanced") }]} />
      <Text size="xs" c="dimmed">{hint}</Text>
    </Group>
    {advanced ? <>
      <Group justify="space-between"><Text component="label" htmlFor="target-ssh-command" size="sm" fw={500}>{t("instances.connection.command")}</Text>{copy}</Group>
      <Textarea id="target-ssh-command" ref={editor} autosize minRows={3} maxRows={8} spellCheck={false} autoComplete="off" autoCapitalize="off"
        description={t("instances.connection.description")} placeholder="ssh -T -e none -oBatchMode=yes user@host" value={command}
        onChange={(event) => {
          const value = event.currentTarget.value.replace(/[\r\n]+/g, " ");
          setManual(value === generated.command ? null : value);
        }}
        onKeyDown={(event) => { if (event.key === "Enter") event.preventDefault(); }}
        styles={{ input: { fontFamily: "var(--mantine-font-family-monospace)", wordBreak: "break-all" } }} />
    </> : <>
      <RouteRows draft={draft} onRouteResize={resetFeedback} />
      <Box component="details" fz="sm">
        <summary style={{ cursor: "pointer" }}>{t("instances.ssh.preview")}</summary>
        <Box component="pre" ref={preview} fz="xs" style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{command || t("instances.ssh.empty")}</Box>
        <Group justify="flex-end" gap={4}>{copy}
          <Button size="xs" variant="default" data-action="convert-ssh" disabled={!command} onClick={() => custom ? setConfirming(true) : replace()}>{t("instances.ssh.convert")}</Button>
        </Group>
      </Box>
    </>}
    {problem && <Text size="xs" c="red" role="alert">{problem}</Text>}
    {custom && <Group gap={4}>
      {confirming && generated.command ? <>
        <Text size="xs">{t("instances.ssh.confirm")}</Text>
        <Button size="xs" variant="default" onClick={() => setConfirming(false)}>{t("instances.ssh.keep")}</Button>
        <Button size="xs" data-action="replace-ssh" onClick={replace}>{t("instances.ssh.replace")}</Button>
      </> : <>
        <Text size="xs" c="dimmed">{advanced ? t("instances.ssh.manualHint") : t("instances.ssh.basicHint")}</Text>
        {generated.command && <Button size="xs" variant="subtle" data-action="regenerate-ssh" onClick={() => setConfirming(true)}>{t("instances.ssh.regenerate")}</Button>}
      </>}
    </Group>}
  </Stack>;
}
