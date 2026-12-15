import { ActionIcon, Button, Group, NativeSelect, Stack, TextInput } from "@mantine/core";
import { IconPlus, IconX } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import type { ProviderModelFields, ProviderModelsList } from "../../../src/gateway/wire/web-types.ts";

type Mapping = ProviderModelFields["thinkingLevelMap"];
type LevelMappingsProps = { api: string; levels: ProviderModelsList["levels"]; value: Mapping; onChange: (value: Mapping) => void };

export default function LevelMappings({ api, levels, value, onChange }: LevelMappingsProps) {
  const { t } = useTranslation();
  const free = levels.filter(level => value[level] === null || (value[level] === undefined && (level === "xhigh" || level === "max")));
  const first = free[0];
  return <Stack gap="xs">
    {levels.filter(level => !free.includes(level)).map(level => <Group key={level} gap="xs" wrap="nowrap" data-level={level}>
      <NativeSelect aria-label={t("providerModels.models.level")} w={112} value={level} data={[level, ...free]} onChange={event => {
        const next = event.currentTarget.value;
        onChange({ ...value, [level]: null, [next]: value[level] ?? "" });
      }} />
      <TextInput flex={1} miw={0} aria-label={t("providerModels.models.mapping")} value={value[level] ?? ""}
        placeholder={value[level] === undefined ? defaultMapping(api, level, t("providerModels.models.default")) : t("providerModels.models.mapping")}
        onChange={event => onChange({ ...value, [level]: event.currentTarget.value })} />
      <ActionIcon variant="subtle" color="gray" aria-label={t("providerModels.models.removeLevel", { level })} data-action="remove-level"
        onClick={() => onChange({ ...value, [level]: null })}><IconX size={16} /></ActionIcon>
    </Group>)}
    {first && <Button variant="subtle" w="fit-content" data-action="add-level" leftSection={<IconPlus size={14} />}
      onClick={() => onChange({ ...value, [first]: "" })}>{t("providerModels.models.addLevel")}</Button>}
  </Stack>;
}

function defaultMapping(api: string, level: string, fallback: string) {
  if (api === "openai-responses" || api === "azure-openai-responses") return level === "off" ? "none" : level;
  return fallback;
}
