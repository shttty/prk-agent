import { Button, Divider, Group, SimpleGrid, Stack, Text, TextInput } from "@mantine/core";
import { IconPlus } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import type { ProviderModelFields } from "../../../src/gateway/wire/web-types.ts";

const labels = [
  ["input", "providerModels.models.inputPrice"], ["output", "providerModels.models.outputPrice"],
  ["cacheRead", "providerModels.models.cacheRead"], ["cacheWrite", "providerModels.models.cacheWrite"],
] as const;
const blank = { input: NaN, output: NaN, cacheRead: NaN, cacheWrite: NaN };
type Cost = ProviderModelFields["cost"];
type ModelPricesProps = { cost: Cost; template: Cost; onChange: (value: Cost) => void };

export default function ModelPrices({ cost, template, onChange }: ModelPricesProps) {
  const { t } = useTranslation();
  const rates = cost ?? blank;
  const tiers = cost?.tiers ?? [];
  return <Stack gap="xs">
    <Group justify="space-between"><Text fw={600}>{t("providerModels.models.fees")}</Text><Text c="dimmed" size="xs">{t("providerModels.models.unit")}</Text></Group>
    {[rates, ...tiers].map((row, i) => {
      const tier = tiers[i - 1];
      return <Stack key={i} gap="xs">
        {tier && <><Divider /><Group wrap="nowrap" gap="xs">
          <TextInput type="number" flex={1} miw={0} min={1} required leftSection={t("providerModels.models.threshold")} leftSectionWidth={72}
            aria-label={t("providerModels.models.threshold")} value={Number.isNaN(tier.inputTokensAbove) ? "" : tier.inputTokensAbove}
            onChange={event => onChange({ ...rates, tiers: tiers.with(i - 1, { ...tier, inputTokensAbove: event.currentTarget.valueAsNumber }) })} />
          <Button variant="subtle" onClick={() => onChange({ ...rates, tiers: tiers.filter(item => item !== tier) })}>{t("providerModels.models.remove")}</Button>
        </Group></>}
        <SimpleGrid cols={{ base: 2, sm: 4 }} spacing="xs">
          {labels.map(([key, label]) => {
            const value = row[key];
            return <TextInput key={key} data-rate={key} label={t(label)} type="number" step="any" min={0} inputMode="decimal"
              value={Number.isNaN(value) ? "" : value} onChange={event => {
                const update = { [key]: event.currentTarget.valueAsNumber };
                onChange(tier ? { ...rates, tiers: tiers.with(i - 1, { ...tier, ...update }) } : { ...rates, ...update });
              }} />;
          })}
        </SimpleGrid>
      </Stack>;
    })}
    <Group gap="xs">
      <Button variant="subtle" data-action="add-tier" leftSection={<IconPlus size={14} />}
        onClick={() => onChange({ ...rates, tiers: [...tiers, { ...blank, inputTokensAbove: NaN }] })}>{t("providerModels.models.addTier")}</Button>
      {template && <Button variant="subtle" data-action="copy-prices" onClick={() => onChange(template)}>{t("providerModels.models.copy")}</Button>}
    </Group>
  </Stack>;
}
