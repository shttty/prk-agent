import { useTranslation } from "react-i18next";
import type { PageApi } from "../../shell/page/page-types.ts";
import type { ConfigDocument, ConfigLayer, ConfigView } from "./memory-types.ts";
import { toFailure } from "../../shell/page/to-failure.ts";
import { setField } from "./set-field.ts";
import { useCallback } from "react";
import { useEffect } from "react";
import { useState } from "react";
import { Button } from "@mantine/core";
import { Collapse } from "@mantine/core";
import { Fieldset } from "@mantine/core";
import { Group } from "@mantine/core";
import { NumberInput } from "@mantine/core";
import { SegmentedControl } from "@mantine/core";
import { Skeleton } from "@mantine/core";
import { Stack } from "@mantine/core";
import { Text } from "@mantine/core";
import { TextInput } from "@mantine/core";
import InlineAlert from "../../design-system/inline-alert/InlineAlert.tsx";
import { PrkSwitch } from "../../design-system/switch/PrkSwitch.tsx";
import LayerCard from "./LayerCard.tsx";
import OverrideForm from "./OverrideForm.tsx";
import { pageErrorMessage } from "../../workbench/store/requests/page-error-message.js";
import { useRelink } from "../list-page/use-relink.ts";

/** Form editor for localmemory.toml and PRK's override; saves are refused if the file changed since it was loaded. */
type ConfigFile = "shared" | "override";

type ConfigError = { message: string; conflict?: boolean };

type ConfigSnapshot = { view: ConfigView; draft: ConfigDocument };
const lastConfig = new Map<ConfigFile, ConfigSnapshot>();

export default function LayerConfig({ api, onSaved }: { api: PageApi; onSaved: () => void }) {
  const { t } = useTranslation();
  const [file, setFile] = useState<ConfigFile>("shared");
  const [configs, setConfigs] = useState<Partial<Record<ConfigFile, ConfigSnapshot>>>(() => Object.fromEntries(lastConfig));
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState<ConfigError | null>(null);
  const [rawOpen, setRawOpen] = useState(false);

  const load = useCallback(async () => {
    setBusy(true); setError(null);
    try {
      const read = (which: ConfigFile): Promise<ConfigView> => api.post("/memory/config/get", { file: which });
      const [shared, override] = await Promise.all([read("shared"), read("override")]);
      const next = {
        shared: { view: shared, draft: shared.document ?? { layers: [] } },
        override: { view: override, draft: override.document ?? {} },
      };
      lastConfig.set("shared", next.shared);
      lastConfig.set("override", next.override);
      setConfigs(next);
    } catch (cause) { if (pageErrorMessage(cause)) setError({ message: toFailure(cause).message }); }
    finally { setBusy(false); }
  }, [api]);
  useEffect(() => { void load(); }, [load]);
  useRelink(load);

  const config = configs[file];
  const failureNotice = error ? <InlineAlert size="sm" id="memory-config-save-error" data-conflict={String(Boolean(error.conflict))}>{error.message}</InlineAlert> : null;
  if (!config) return <Stack id="memory-config" data-file={file} aria-busy={busy}>{failureNotice ?? <Skeleton h={160} animate={busy} />}</Stack>;

  const { view, draft } = config;
  const change = (next: ConfigDocument) => setConfigs((current) => ({ ...current, [file]: { view, draft: next } }));
  const save = async () => {
    setBusy(true); setError(null);
    try {
      const saved: ConfigView = await api.post("/memory/config/save", { file, document: draft, hash: view.hash });
      const next = { view: saved, draft: saved.document ?? {} };
      lastConfig.set(file, next);
      setConfigs((current) => ({ ...current, [file]: next }));
      onSaved();
    } catch (cause) { if (pageErrorMessage(cause)) { const failure = toFailure(cause); setError({ message: failure.message, conflict: failure.code === "CONFLICT" }); } }
    finally { setBusy(false); }
  };

  const layers: ConfigLayer[] = draft.layers ?? [];
  const setLayers = (next: ConfigLayer[]) => change({ ...draft, layers: next });
  const review = draft.review ?? {};
  return <Stack gap="md" id="memory-config" data-file={file} aria-busy={busy}>
    <SegmentedControl id="memory-config-file" value={file} onChange={(value) => { setFile(value === "override" ? "override" : "shared"); setError(null); }}
      data={[{ label: t("memorySettings.config.shared"), value: "shared" }, { label: "PRK", value: "override" }]} />
    <Text size="xs" c="dimmed" id="memory-config-path" data-exists={String(view.exists)}>{view.path}</Text>
    {view.error ? <InlineAlert size="sm" id="memory-config-parse-error">{view.error}</InlineAlert> : null}
    {failureNotice}
    <Fieldset unstyled p={0} m={0} bd={0} miw={0} disabled={busy}>
      {file === "shared" ? <Stack gap="md" id="memory-shared-form">
        <TextInput size="xs" label={t("memorySettings.config.projectsDirectory")} value={draft.projectsDirectory ?? ""} placeholder="~/memories/projects" data-field="projectsDirectory"
          onChange={(event) => change(setField(draft, "projectsDirectory", event.currentTarget.value || undefined))} />
        <Group gap="md" align="flex-end" wrap="wrap">
          <PrkSwitch checked={review.enabled !== false} aria-label={t("memorySettings.config.review")} data-field="review-enabled" onChange={(event) => change({ ...draft, review: setField(review, "enabled", event.currentTarget.checked ? undefined : false) })} />
          {(["userTurns", "toolCalls"] as const).map((field) => <NumberInput key={field} size="xs" w={160} min={1} max={1000} allowDecimal={false} data-field={`review-${field}`}
            label={field === "userTurns" ? t("memorySettings.config.userTurns") : t("memorySettings.config.toolCalls")} placeholder={field === "userTurns" ? "10" : "15"} value={review[field] ?? ""}
            onChange={(value) => change({ ...draft, review: setField(review, field, typeof value === "number" ? value : undefined) })} />)}
        </Group>
        {layers.map((layer, index) => <LayerCard key={index} layer={layer} index={index} count={layers.length}
          onChange={(field, value) => setLayers(layers.map((item, at) => at === index ? setField(item, field, value) : item))}
          onMove={(step) => { const next = [...layers]; const other = next[index + step]; const mine = next[index]; if (!other || !mine) return; next[index] = other; next[index + step] = mine; setLayers(next); }}
          onRemove={() => setLayers(layers.filter((_, at) => at !== index))} />)}
        <Group><Button size="compact-sm" variant="default" data-action="shared-add-layer" onClick={() => setLayers([...layers, { name: "", path: "", description: "", capacityCharacters: 2000 }])}>{t("memorySettings.config.add")}</Button></Group>
      </Stack> : <OverrideForm document={draft} shared={configs.shared?.draft} onChange={change} />}
    </Fieldset>
    <Group justify="space-between">
      <Button size="compact-sm" variant="subtle" id="memory-config-raw-toggle" onClick={() => setRawOpen((open) => !open)}>{rawOpen ? t("memorySettings.config.collapse") : t("memorySettings.config.expand")}</Button>
      <Group gap="xs">
        {error?.conflict ? <Button size="xs" variant="default" id="memory-config-reload" disabled={busy} onClick={() => void load()}>{t("memorySettings.config.reload")}</Button> : null}
        <Button size="xs" id="memory-config-save" loading={busy} onClick={() => void save()}>{t("memorySettings.config.save")}</Button>
      </Group>
    </Group>
    <Collapse expanded={rawOpen}><pre className="memory-config-raw" id="memory-config-raw">{view.raw ?? ""}</pre></Collapse>
  </Stack>;
}
