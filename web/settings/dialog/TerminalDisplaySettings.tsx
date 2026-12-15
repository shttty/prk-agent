import { useTranslation } from "react-i18next";
import { NumberInput, TextInput } from "@mantine/core";
import { IconTerminal2 } from "@tabler/icons-react";
import { useTerminalFontSize } from "../../workspace/terminal/font-size/use-terminal-font-size.ts";
import { useTerminalShell } from "../../workspace/terminal/use-terminal-shell.ts";
import { TERMINAL_FONT_SIZE } from "../../workspace/terminal/terminal-constants.ts";

const label = "settings.terminal.font";

export function TerminalDisplaySettings() {
  const { t } = useTranslation();
  const [size, setSize] = useTerminalFontSize();
  const [shell, setShell] = useTerminalShell("pi-terminal-shell");
  const [fallback, setFallback] = useTerminalShell("pi-terminal-fallback-shell");
  return <section className="settings-section" data-section="terminal-display">
    <h3 className="pi-settings-heading">{t("settings.terminal.heading")}</h3>
    <div className="pi-settings-group">
      <div className="pi-settings-row is-static">
        <span className="pi-settings-icon" aria-hidden="true"><IconTerminal2 size={16} stroke={1.7} /></span>
        <span className="pi-settings-title">{t(label)}</span>
        <NumberInput id="setting-terminal-font-size" aria-label={t("settings.terminal.ariaLabel")} size="xs" w={84} value={size} min={TERMINAL_FONT_SIZE.min} max={TERMINAL_FONT_SIZE.max}
          allowDecimal={false} clampBehavior="strict" suffix=" px" onChange={(value) => { if (typeof value === "number" && Number.isInteger(value)) setSize(value); }} />
      </div>
      <div className="pi-settings-row is-static">
        <span className="pi-settings-icon" aria-hidden="true"><IconTerminal2 size={16} stroke={1.7} /></span>
        <label className="pi-settings-title" htmlFor="setting-terminal-shell">{t("settings.terminal.shell")}</label>
        <TextInput id="setting-terminal-shell" size="xs" w="min(50%, 240px)" placeholder={fallback ? t("settings.terminal.useFallback") : t("settings.terminal.defaultBash")} spellCheck={false}
          value={shell} onChange={(event) => setShell(event.currentTarget.value)} />
      </div>
      <div className="pi-settings-row is-static">
        <span className="pi-settings-icon" aria-hidden="true"><IconTerminal2 size={16} stroke={1.7} /></span>
        <label className="pi-settings-title" htmlFor="setting-terminal-fallback-shell">{t("settings.terminal.fallback")}</label>
        <TextInput id="setting-terminal-fallback-shell" size="xs" w="min(50%, 240px)" placeholder={t("settings.terminal.unset")} spellCheck={false}
          value={fallback} onChange={(event) => setFallback(event.currentTarget.value)} />
      </div>
    </div>
  </section>;
}
