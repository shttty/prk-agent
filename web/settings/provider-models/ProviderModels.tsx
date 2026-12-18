import { useCallback, useEffect, useState } from "react";
import { Button, Checkbox, Group, Paper, Stack, Text, UnstyledButton } from "@mantine/core";
import { IconChevronRight, IconPlus, IconRefresh } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import type { ProviderModel, ProviderModelsChange, ProviderModelsList, ProviderModelsDiscovery, ModelTemplate, ProviderSourceResult } from "../../../src/gateway/wire/web-types.ts";
import type { PageApi } from "../../shell/page/page-types.ts";
import InlineAlert from "../../design-system/inline-alert/InlineAlert.tsx";
import ModelEditor from "./ModelEditor.tsx";

const path = "/settings/provider-models";
type Candidate = { id: string; model?: ProviderModel; template?: ModelTemplate; selected?: boolean; edited?: boolean };
type ProviderModelsProps = { api: PageApi; providerId: string; onBack: () => void };

export default function ProviderModels({ api, providerId, onBack }: ProviderModelsProps) {
  const { t } = useTranslation();
  const [catalog, setCatalog] = useState<ProviderModelsList>();
  const [pending, setPending] = useState<Candidate[]>([]);
  const [editing, setEditing] = useState<Candidate>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const load = useCallback(async () => {
    try { setCatalog(await api.post<ProviderModelsList>(`${path}/list`, { providerId })); }
    catch { setError(t("providerModels.models.loadError")); setCatalog(undefined); }
  }, [api, providerId, t]);
  useEffect(() => { void load(); }, [load]);
  const configured = catalog?.configured ?? [];
  const duplicate = (id: string) => configured.some(model => model.id === id) || pending.some(row => row.id === id);
  const discover = async () => {
    if (!catalog) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const result = await api.post<ProviderModelsDiscovery>(`${path}/discover`, { providerId });
      if ("code" in result) { setError(t("providerModels.models.pullError")); return; }
      const additions = result.ids.filter(id => !duplicate(id)).map(id => {
        const matches = catalog.templates.filter(item => item.builtin && item.id === id);
        const template = matches.length === 1 ? matches[0] : undefined;
        return template ? { id, selected: true, template, model: { id, api: catalog.api, fields: template.fields } } : { id };
      });
      if (!additions.length) setNotice(t("providerModels.models.noNew"));
      setPending([...pending, ...additions]);
    } catch { setError(t("providerModels.models.pullError")); }
    finally { setBusy(false); }
  };
  const save = async (changes: ProviderModelsChange["changes"]) => {
    setBusy(true); setError(""); setNotice("");
    try {
      const result = await api.post<ProviderSourceResult>(`${path}/apply`, { providerId, changes });
      setEditing(undefined);
      setPending(pending.filter(row => !changes.some(change => change.id === row.id)));
      if (!result.refreshed) { setError(t("providerModels.models.refreshError")); setCatalog(undefined); return; }
      setNotice(t("providerModels.models.saved"));
      await load();
    } catch { setError(t("providerModels.models.saveError")); }
    finally { setBusy(false); }
  };
  const edit = (row: Candidate) => { setError(""); setNotice(""); setEditing(row); };
  const selected = pending.flatMap(row => row.selected && row.model ? [row.model] : []);
  if (editing && catalog) return <Stack>
    {error && <InlineAlert>{error}</InlineAlert>}
    <ModelEditor {...editing} providerId={providerId} busy={busy} catalog={catalog} duplicate={duplicate} onBack={() => setEditing(undefined)}
      onRemove={({ id, api, fields, hasOverride }) => void save([{ id, api, before: fields, remove: true, hasOverride }])}
      onApply={(model, template) => {
        const saved = configured.find(row => row.id === model.id);
        if (saved) { void save([{ ...model, before: saved.fields }]); return; }
        const candidate = { id: model.id, model, template, selected: true, edited: true };
        setPending(editing.id ? pending.map(row => row === editing ? candidate : row) : [candidate, ...pending]);
        setEditing(undefined);
      }} />
  </Stack>;
  return <Stack id="provider-models" gap="md">
    <Group justify="space-between" gap="xs">
      <Button size="compact-sm" variant="subtle" disabled={busy} onClick={onBack}>{t("providerModels.models.back")}</Button>
      <Text fw={600}>{t("providerModels.models.title")}</Text>
      {catalog?.discoverable && <Button size="compact-sm" variant="light" data-action="discover-models" leftSection={<IconRefresh size={14} />}
        disabled={busy} onClick={() => void discover()}>{t("providerModels.models.pull")}</Button>}
    </Group>
    {error && <InlineAlert>{error}</InlineAlert>}
    {notice && <Text size="sm" c="teal" role="status">{notice}</Text>}
    {catalog && <>
      <Group justify="space-between"><Text fw={600}>{providerId}</Text><Text size="xs" c="dimmed">{catalog.api}</Text></Group>
      {pending.length > 0 && <>
        <Group justify="space-between"><Text size="sm">{t("providerModels.models.new", { total: pending.length })}</Text>
          <Text size="sm">{t("providerModels.models.selected", { total: selected.length })}</Text></Group>
        <Paper withBorder p="xs"><Stack gap="sm">
          {pending.map(row => <Group key={row.id} wrap="nowrap" data-pending-id={row.id}>
            <Checkbox aria-label={row.id} disabled={busy || !row.model} checked={!!row.selected}
              onChange={() => setPending(pending.map(item => item === row ? { ...row, selected: !row.selected } : item))} />
            <UnstyledButton flex={1} miw={0} disabled={busy} data-action="edit-candidate" onClick={() => edit(row)}>
              <Text fw={600} size="sm" style={{ overflowWrap: "anywhere" }}>{row.id}</Text>
              <Text size="xs" c={row.model ? "teal" : "orange"}>{row.edited ? t("providerModels.models.edited") : row.model ? t("providerModels.models.matched") : t("providerModels.models.unmatched")}
                {row.template && ` · ${row.template.provider} / ${row.template.id} · ${row.template.api}`}</Text>
              {row.model && <Text size="xs" c="dimmed">{t("providerModels.models.summary", { window: row.model.fields.contextWindow, max: row.model.fields.maxTokens })}</Text>}
            </UnstyledButton>
          </Group>)}
        </Stack></Paper>
      </>}
      <Text size="sm" c="dimmed">{t("providerModels.models.configured", { total: configured.length })}</Text>
      {configured.map(model => <UnstyledButton key={model.id} disabled={busy} data-configured-id={model.id} onClick={() => edit({ id: model.id, model })}>
        <Group justify="space-between" wrap="nowrap"><Text size="sm" style={{ overflowWrap: "anywhere" }}>{model.id}</Text><IconChevronRight size={15} /></Group>
      </UnstyledButton>)}
      <Group justify="space-between" gap="xs">
        <Button variant="subtle" leftSection={<IconPlus size={14} />} data-action="add-model" disabled={busy} onClick={() => edit({ id: "" })}>{t("providerModels.models.manual")}</Button>
        {pending.length > 0 && <Button data-action="import-models" disabled={busy || !selected.length} onClick={() => void save(selected)}>{t("providerModels.models.import", { total: selected.length })}</Button>}
      </Group>
    </>}
  </Stack>;
}
