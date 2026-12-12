import { SettingsSelect } from "../select/SettingsSelect.tsx";
import { IconLayoutRows } from "@tabler/icons-react";
import { useTurnFoldMode } from "../../chat/transcript/turns/use-turn-fold-mode.js";
import type { useTranscriptEffects } from "../../chat/transcript/use-transcript-effects.js";
import type { TurnFoldMode } from "../../chat/transcript/presentation-types.js";

const presets = [
  { value: "expanded", label: "全展开", mode: "segmented", tools: true, thinking: true },
  { value: "thinking", label: "只折思考", mode: "segmented", tools: true, thinking: false },
  { value: "segmented", label: "分别折叠", mode: "segmented", tools: false, thinking: false },
  { value: "whole", label: "合并为一行", mode: "whole", tools: false, thinking: false },
] satisfies { value: string; label: string; mode: TurnFoldMode; tools: boolean; thinking: boolean }[];

type TurnFoldSettingProps = { preferences: ReturnType<typeof useTranscriptEffects> };
export function TurnFoldSetting({ preferences }: TurnFoldSettingProps) {
  const [mode, setMode] = useTurnFoldMode();
  const { expandTools: [tools, setTools], expandThinking: [thinking, setThinking] } = preferences;
  const selected = presets.find((item) => item.mode === mode && item.tools === tools && item.thinking === thinking);
  const custom = `${mode === "whole" ? "合并" : "分段"} · 展开${tools ? thinking ? "工具和思考" : "工具" : "思考"}`;
  const options = selected ? presets : [...presets, { value: "custom", label: custom, disabled: true }];
  const choose = (value: string) => {
    const preset = presets.find((item) => item.value === value);
    if (!preset) return;
    setMode(preset.mode);
    setTools(preset.tools);
    setThinking(preset.thinking);
  };
  return <div className="pi-settings-row is-static is-select">
    <span className="pi-settings-icon" aria-hidden="true"><IconLayoutRows size={16} stroke={1.7} /></span>
    <label className="pi-settings-title" htmlFor="setting-turn-fold-mode">助手回合折叠方式</label>
    <SettingsSelect id="setting-turn-fold-mode" size="xs" w={236} value={selected?.value ?? "custom"} options={options} onChange={choose} />
  </div>;
}
