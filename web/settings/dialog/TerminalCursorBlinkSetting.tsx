import { useTranslation } from "react-i18next";
import { IconCursorText } from "@tabler/icons-react";
import { PrkSwitch } from "../../design-system/switch/PrkSwitch.tsx";
import { useTerminalCursorBlink } from "../../workspace/terminal/use-terminal-cursor-blink.ts";

export function TerminalCursorBlinkSetting() {
  const { t } = useTranslation();
  const [enabled, setEnabled] = useTerminalCursorBlink();
  return <div className="pi-settings-row is-static">
    <span className="pi-settings-icon" aria-hidden="true"><IconCursorText size={16} stroke={1.7} /></span>
    <label className="pi-settings-title" htmlFor="setting-terminal-cursor-blink">{t("settings.cursor.label")}</label>
    <PrkSwitch id="setting-terminal-cursor-blink" checked={enabled} onChange={(event) => setEnabled(event.currentTarget.checked)} />
  </div>;
}
