import { useState } from "react";
import { Button, Checkbox, Divider, Group, Modal, Select, SimpleGrid, Stack, Text, TextInput } from "@mantine/core";
import { useTranslation } from "react-i18next";
import type { ProviderModel, ProviderModelFields, ProviderModelsList, ModelTemplate } from "../../../src/gateway/wire/web-types.ts";
import InlineAlert from "../../design-system/inline-alert/InlineAlert.tsx";
import LevelMappings from "./LevelMappings.tsx";
import ModelPrices from "./ModelPrices.tsx";

const empty: ProviderModelFields = { contextWindow: 0, maxTokens: 0, input: ["text"], reasoning: false, thinkingLevelMap: {} };
type ModelEditorProps = {
  catalog: ProviderModelsList; providerId: string; id: string; model?: ProviderModel; template?: ModelTemplate;
  onRemove: (saved: ProviderModelsList["configured"][number]) => void;
  busy: boolean; duplicate: (id: string) => boolean; onBack: () => void; onApply: (model: ProviderModel, template?: ModelTemplate) => void;
};

export default function ModelEditor({ catalog, providerId, id, model, template, busy, duplicate, onBack, onApply, onRemove }: ModelEditorProps) {
  const { t } = useTranslation();
  const [name, setName] = useState(id);
  const [fields, setFields] = useState(model?.fields ?? empty);
  const [selected, select] = useState(template);
  const [invalid, setInvalid] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const saved = catalog.configured.find(row => row.id === id);
  const api = model?.api ?? catalog.api;
  const choices = catalog.templates.toSorted((a, b) => Number(b.id === name) - Number(a.id === name));
  const selectedIndex = selected ? choices.findIndex(item => item.id === selected.id && item.provider === selected.provider && item.builtin === selected.builtin) : -1;
  const options = choices.map(({ id, provider, api, builtin }, index) => ({
    value: String(index), label: `${provider} / ${id} · ${api} · ${builtin ? t("providerModels.models.builtin") : t("providerModels.models.local")}`,
  }));
  const update = (patch: Partial<ProviderModelFields>) => { setFields({ ...fields, ...patch }); setInvalid(false); };
  const apply = () => {
    const target = id || name.trim();
    const cost = fields.cost;
    const tiers = cost?.tiers ?? [];
    const prices = cost ? [cost, ...tiers].flatMap(r => [r.input, r.output, r.cacheRead, r.cacheWrite]) : [];
    const noPrice = !saved && !tiers.length && prices.every(Number.isNaN);
    const thinkingLevelMap = { ...fields.thinkingLevelMap };
    for (const level of catalog.levels) {
      if (!fields.reasoning && thinkingLevelMap[level]?.trim() === "") thinkingLevelMap[level] = null;
    }
    const levels = catalog.levels.filter(level => {
      const value = thinkingLevelMap[level];
      return value !== null && (value !== undefined || (level !== "xhigh" && level !== "max"));
    });
    if (!target || (!id && duplicate(target)) || fields.maxTokens > fields.contextWindow || !fields.input.length
      || (fields.reasoning && !levels.length) || levels.some(level => thinkingLevelMap[level]?.trim() === "")
      || (!noPrice && prices.some(Number.isNaN)) || tiers.some((row, i) => row.inputTokensAbove <= (tiers[i - 1]?.inputTokensAbove ?? 0))) {
      setInvalid(true); return;
    }
    onApply({ id: target, api, fields: { ...fields, thinkingLevelMap, cost: noPrice ? undefined : cost } }, selected);
  };
  return <form onSubmit={event => { event.preventDefault(); apply(); }}>
    <Stack gap="md">
      <Group justify="space-between"><Button variant="subtle" onClick={onBack} disabled={busy}>{t("providerModels.models.back")}</Button>
        <Text fw={600}>{id ? t("providerModels.models.edit") : t("providerModels.models.manual")}</Text></Group>
      <Text size="sm" c="dimmed">{providerId} · {api}</Text>
      {id ? <Text fw={600} style={{ overflowWrap: "anywhere" }}>{id}</Text> : <TextInput required data-action="model-id" label={t("providerModels.models.id")} value={name} onChange={event => setName(event.currentTarget.value)} />}
      <Select label={t("providerModels.models.template")} placeholder={t("providerModels.models.custom")} searchable clearable limit={60}
        comboboxProps={{ withinPortal: true, zIndex: 400, shadow: "md", position: "bottom-start", middlewares: { flip: true, shift: true } }}
        classNames={{ dropdown: "pi-settings-select-dropdown", option: "pi-settings-select-option pi-settings-select-label" }}
        data-action="model-template" data={options} value={selectedIndex < 0 ? null : String(selectedIndex)} onChange={value => {
          const item = value === null ? undefined : choices[Number(value)];
          select(item);
          if (item) update({ ...item.fields, cost: fields.cost });
        }} />
      <SimpleGrid cols={2} spacing="sm">
        <TextInput type="number" required min={1} label={t("providerModels.models.context")} value={fields.contextWindow || ""}
          onChange={event => update({ contextWindow: event.currentTarget.valueAsNumber })} />
        <TextInput type="number" required min={1} label={t("providerModels.models.output")} value={fields.maxTokens || ""}
          onChange={event => update({ maxTokens: event.currentTarget.valueAsNumber })} />
      </SimpleGrid>
      <Group gap="md">
        {(["text", "image"] as const).map(type => <Checkbox key={type} label={type === "text" ? t("providerModels.models.text") : t("providerModels.models.image")}
          checked={fields.input.includes(type)} onChange={event => update({ input: event.currentTarget.checked ? [...fields.input, type] : fields.input.filter(value => value !== type) })} />)}
        <Checkbox label={t("providerModels.models.reasoning")} checked={fields.reasoning} onChange={event => update({ reasoning: event.currentTarget.checked })} />
      </Group>
      {fields.reasoning && <LevelMappings api={api} levels={catalog.levels} value={fields.thinkingLevelMap} onChange={thinkingLevelMap => update({ thinkingLevelMap })} />}
      <Divider />
      <ModelPrices cost={fields.cost} template={selected?.fields.cost} onChange={cost => update({ cost })} />
      {invalid && <InlineAlert>{t("providerModels.models.invalid")}</InlineAlert>}
      <Group gap="xs">
        {saved && <Button type="button" variant="subtle" color="red" data-action="remove-model" disabled={busy}
          onClick={() => setConfirming(true)}>{t("providerModels.models.removeFromSource")}</Button>}
        <Button flex={1} type="submit" data-action="apply-model" loading={busy}>{t("providerModels.models.apply")}</Button>
      </Group>
      {saved && <Modal opened={confirming} onClose={() => setConfirming(false)} centered size="sm" title={t("providerModels.models.removeFromSource")}>
        <Stack>
          <Text size="sm" style={{ overflowWrap: "anywhere" }}>{t("providerModels.models.confirmRemoval", { provider: providerId, model: id })}</Text>
          {saved.hasOverride && <Text size="sm" c="red" data-override-warning>{t("providerModels.models.removeOverride")}</Text>}
          <Group justify="flex-end">
            <Button type="button" variant="default" data-action="cancel-remove-model" onClick={() => setConfirming(false)}>{t("providerModels.models.cancel")}</Button>
            <Button type="button" color="red" data-action="confirm-remove-model" onClick={() => { setConfirming(false); onRemove(saved); }}>{t("providerModels.models.remove")}</Button>
          </Group>
        </Stack>
      </Modal>}
    </Stack>
  </form>;
}
