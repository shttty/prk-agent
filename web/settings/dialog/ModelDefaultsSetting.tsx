import { useTranslation } from "react-i18next";
import { useEffect, useState } from "react";
import { Group, Stack, Text } from "@mantine/core";
import type { ModelCatalog, ModelDefaultsChange, ModelDefaultsSettings } from "../../../src/gateway/wire/web-types.ts";
import type { PageApi } from "../../shell/page/page-types.ts";
import InlineAlert from "../../design-system/inline-alert/InlineAlert.tsx";
import { pageErrorMessage } from "../../workbench/store/requests/page-error-message.ts";
import { modelSelectOptions } from "../select/model-select-options.ts";
import { SettingsSelect } from "../select/SettingsSelect.tsx";
import { ALL_THINKING } from "../select/thinking-constants.ts";

const path = "/settings/model-defaults";

type ModelDefaultsSettingProps = { api: PageApi };
export function ModelDefaultsSetting({ api }: ModelDefaultsSettingProps) {
  const { t } = useTranslation();
  const [settings, setSettings] = useState<ModelDefaultsSettings | null>(null);
  const [models, setModels] = useState<ModelCatalog["models"]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    let current = true;
    Promise.all([api.get<ModelDefaultsSettings>(path), api.get<ModelCatalog>("/models")]).then(([defaults, catalog]) => {
      if (!current) return;
      setModels(catalog.models);
      setSettings(defaults);
    }).catch((cause: unknown) => {
      if (current) setError(pageErrorMessage(cause) || t("settings.models.loadFailed"));
    });
    return () => { current = false; };
  }, [api, t]);

  const save = async (change: ModelDefaultsChange) => {
    setSaving(true);
    setError("");
    try { setSettings(await api.post<ModelDefaultsSettings>(path, change)); }
    catch (cause) { setError(pageErrorMessage(cause) || t("settings.models.saveFailed")); }
    finally { setSaving(false); }
  };

  const follow = { value: "", label: t("settings.models.follow") };
  const levelsFor = (model?: string): readonly string[] => models.find((entry) => entry.value === model)?.thinkingLevels ?? ALL_THINKING;
  const title = t("settings.models.automatic");
  const { model, thinkingLevel } = settings?.automatic ?? {};
  const options = modelSelectOptions(models, model ?? "", follow.label);
  const levels = levelsFor(model ?? settings?.manual.model);
  const thinkingOptions = [follow, ...levels.map((level) => ({ value: level, label: level }))];
  const disabled = !settings || saving;
  return <section className="settings-section" data-section="model-defaults" data-status={error ? "failed" : saving ? "saving" : settings ? "ready" : "loading"}>
    <h3 className="pi-settings-heading">{t("settings.models.heading")}</h3>
    <div className="pi-settings-group">
      <div className="pi-settings-row is-static">
        <Stack gap={5} w="100%" miw={0}>
          <Group gap="xs" justify="space-between">
            <Text size="sm" fw={500}>{title}</Text>
            <Text size="xs" c="dimmed">{t("settings.models.automaticHint")}</Text>
          </Group>
          <Group gap="xs" wrap="nowrap">
            <SettingsSelect id="setting-automatic-model" aria-label={t("settings.models.modelLabel", { title })} placeholder={t("settings.models.modelPlaceholder")} searchable
              nothingFoundMessage={t("settings.models.noMatches")} size="xs" flex={1} miw={0} disabled={disabled}
              options={options} value={model ?? ""} onChange={(next) => {
                const supported = levelsFor(next || settings?.manual.model);
                void save({ automatic: {
                  ...(next ? { model: next } : {}),
                  ...(thinkingLevel && supported.includes(thinkingLevel) ? { thinkingLevel } : {}),
                } });
              }} />
            <SettingsSelect id="setting-automatic-thinking" aria-label={t("settings.models.thinkingLabel", { title })} placeholder={t("settings.models.thinkingPlaceholder")} size="xs" w={110}
              options={thinkingOptions} value={thinkingLevel ?? ""} disabled={disabled} onChange={(next) => {
                const level = ALL_THINKING.find((item) => item === next);
                void save({ automatic: { ...(model ? { model } : {}), ...(level ? { thinkingLevel: level } : {}) } });
              }} />
          </Group>
        </Stack>
      </div>
    </div>
    {error ? <InlineAlert role="alert">{error}</InlineAlert> : null}
  </section>;
}
