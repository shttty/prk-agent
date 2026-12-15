import { useTranslation } from "react-i18next";
import { MessageImagesSetting } from "./MessageImagesSetting.tsx";
import { NoAnimationSetting } from "./NoAnimationSetting.tsx";
import { TerminalCursorBlinkSetting } from "./TerminalCursorBlinkSetting.tsx";
import { TurnFoldSetting } from "./TurnFoldSetting.tsx";
import { TranscriptEffectsSettings } from "./TranscriptEffectsSettings.tsx";
import { useTranscriptEffects } from "../../chat/transcript/use-transcript-effects.js";

export function VisualEffectsSettings({ setShowImages }: { setShowImages: (enabled: boolean) => void }) {
  const { t } = useTranslation();
  const preferences = useTranscriptEffects();
  return <>
    <section className="settings-section" data-section="conversation-display">
      <h3 className="pi-settings-heading">{t("settings.effects.chat")}</h3>
      <div className="pi-settings-group">
        <TurnFoldSetting preferences={preferences} />
        <TranscriptEffectsSettings preferences={preferences} />
        <MessageImagesSetting setShowImages={setShowImages} />
      </div>
    </section>
    <section className="settings-section" data-section="interface-motion">
      <h3 className="pi-settings-heading">{t("settings.effects.motion")}</h3>
      <div className="pi-settings-group"><NoAnimationSetting /><TerminalCursorBlinkSetting /></div>
    </section>
  </>;
}
