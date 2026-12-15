import { useTranslation } from "react-i18next";
import { SettingsSelect } from "../select/SettingsSelect.tsx";
import { IconLayoutRows } from "@tabler/icons-react";
import type { useTranscriptEffects } from "../../chat/transcript/use-transcript-effects.js";
import type { TurnFoldMode } from "../../chat/transcript/presentation-types.js";

const presets = [
  { value: "expanded", label: "settings.turnFold.expanded", mode: "segmented", tools: true, thinking: true },
  { value: "thinking", label: "settings.turnFold.thinking", mode: "segmented", tools: true, thinking: false },
  { value: "segmented", label: "settings.turnFold.segmented", mode: "segmented", tools: false, thinking: false },
  { value: "whole", label: "settings.turnFold.whole", mode: "whole", tools: false, thinking: false },
] as const satisfies { value: string; label: string; mode: TurnFoldMode; tools: boolean; thinking: boolean }[];

type TurnFoldSettingProps = { preferences: ReturnType<typeof useTranscriptEffects> };
export function TurnFoldSetting({ preferences }: TurnFoldSettingProps) {
  const { t } = useTranslation();
  const [mode, setMode] = preferences.turnFoldMode;
  const { expandTools: [tools, setTools], expandThinking: [thinking, setThinking] } = preferences;
  const selected = presets.find((item) => item.mode === mode && item.tools === tools && item.thinking === thinking);
  const custom = t("settings.turnFold.custom", { mode: mode === "whole" ? t("settings.turnFold.combined") : t("settings.turnFold.segmentedMode"), items: tools ? thinking ? t("settings.turnFold.both") : t("settings.turnFold.tools") : t("settings.turnFold.thoughts") });
  const choices = presets.map(({ value, label }) => ({ value, label: t(label) }));
  const options = selected ? choices : [...choices, { value: "custom", label: custom, disabled: true }];
  const choose = (value: string) => {
    const preset = presets.find((item) => item.value === value);
    if (!preset) return;
    setMode(preset.mode);
    setTools(preset.tools);
    setThinking(preset.thinking);
  };
  return <div className="pi-settings-row is-static is-select">
    <span className="pi-settings-icon" aria-hidden="true"><IconLayoutRows size={16} stroke={1.7} /></span>
    <label className="pi-settings-title" htmlFor="setting-turn-fold-mode">{t("settings.turnFold.label")}</label>
    <SettingsSelect id="setting-turn-fold-mode" size="xs" w={236} value={selected?.value ?? "custom"} options={options} onChange={choose} />
  </div>;
}
