import { useTranslation } from "react-i18next";
import type { Icon } from "@tabler/icons-react";
import { IconBrain, IconChevronDown, IconTextCaption, IconTextWrap, IconTool } from "@tabler/icons-react";
import { PrkSwitch } from "../../design-system/switch/PrkSwitch.tsx";
import type { useTranscriptEffects } from "../../chat/transcript/use-transcript-effects.js";

const properties = [
  { key: "foldInterimText", id: "setting-fold-interim-text", label: "settings.transcript.foldInterim", Icon: IconTextWrap },
  { key: "showThinking", id: "setting-show-thinking", label: "settings.transcript.showThinking", Icon: IconBrain },
  { key: "expandTools", id: "setting-expand-tools", label: "settings.transcript.expandTools", Icon: IconTool },
  { key: "expandThinking", id: "setting-expand-thinking", label: "settings.transcript.expandThinking", Icon: IconChevronDown },
  { key: "streamOutput", id: "setting-stream-output", label: "settings.transcript.stream", Icon: IconTextCaption },
] as const satisfies { key: Exclude<keyof ReturnType<typeof useTranscriptEffects>, "turnFoldMode">; id: string; label: string; Icon: Icon }[];

type TranscriptEffectsSettingsProps = { preferences: ReturnType<typeof useTranscriptEffects> };
export function TranscriptEffectsSettings({ preferences }: TranscriptEffectsSettingsProps) {
  const { t } = useTranslation();
  return properties.map(({ key, id, label, Icon }) => {
    const [enabled, setEnabled] = preferences[key];
    return <div key={id} className="pi-settings-row is-static">
      <span className="pi-settings-icon" aria-hidden="true"><Icon size={16} stroke={1.7} /></span>
      <label className="pi-settings-title" htmlFor={id}>{t(label)}</label>
      <PrkSwitch id={id} checked={enabled} onChange={(event) => setEnabled(event.currentTarget.checked)} />
    </div>;
  });
}
