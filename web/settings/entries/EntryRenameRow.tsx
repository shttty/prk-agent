import { useTranslation } from "react-i18next";
import { useState, type FormEvent } from "react";
import { Button, Group, Stack, Text, TextInput } from "@mantine/core";
import type { EntryRecord } from "../../../src/gateway/wire/web-types.ts";
import type { WorkbenchActions } from "../../sessions/workbench-actions-types.ts";
import { FormError } from "../../design-system/form-error/FormError.tsx";

type EntryRenameRowProps = { entry: EntryRecord; sessionName: string | undefined; api: WorkbenchActions["api"] };

export function EntryRenameRow({ entry, sessionName, api }: EntryRenameRowProps) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const label = (draft ?? entry.label).trim();
  const canSave = Boolean(label && label !== entry.label);
  async function save(event: FormEvent) {
    event.preventDefault();
    if (saving || !canSave) return;
    setSaving(true);
    setError("");
    try {
      await api.post(`/entries/${encodeURIComponent(entry.entryId)}/rename`, { label });
      setDraft(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("entries.rename.failed"));
    } finally { setSaving(false); }
  }
  return <form data-entry-id={entry.entryId} onSubmit={(event) => void save(event)}>
    <Stack gap={4}>
      <Text size="xs" c="dimmed" truncate title={entry.entryId}>{t("entries.rename.binding", { id: entry.entryId, session: sessionName || entry.sessionId || t("entries.rename.unbound") })}</Text>
      <Group wrap="nowrap" gap="xs">
        <TextInput aria-label={t("entries.rename.label", { id: entry.entryId })} data-action="edit-entry-label" flex={1} miw={0} value={draft ?? entry.label} readOnly={saving} onChange={(event) => { setDraft(event.currentTarget.value); setError(""); }} />
        <Button type="submit" variant="default" data-action="save-entry-label" disabled={!canSave} loading={saving}>{t("entries.rename.save")}</Button>
      </Group>
      <FormError>{error}</FormError>
    </Stack>
  </form>;
}
