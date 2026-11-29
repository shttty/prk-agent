import { NumberInput, TextInput } from "@mantine/core";
import { IconTerminal2 } from "@tabler/icons-react";
import { useTerminalFontSize } from "../../workspace/terminal/font-size/use-terminal-font-size.ts";
import { useTerminalShell } from "../../workspace/terminal/use-terminal-shell.ts";
import { TERMINAL_FONT_SIZE } from "../../workspace/terminal/terminal-constants.ts";

const label = "终端字号";

export function TerminalDisplaySettings() {
  const [size, setSize] = useTerminalFontSize();
  const [shell, setShell] = useTerminalShell("pi-terminal-shell");
  const [fallback, setFallback] = useTerminalShell("pi-terminal-fallback-shell");
  return <section className="settings-section" data-section="terminal-display">
    <h3 className="pi-settings-heading">终端</h3>
    <div className="pi-settings-group">
      <div className="pi-settings-row is-static">
        <span className="pi-settings-icon" aria-hidden="true"><IconTerminal2 size={16} stroke={1.7} /></span>
        <span className="pi-settings-title">{label}</span>
        <NumberInput id="setting-terminal-font-size" aria-label={label} size="xs" w={84} value={size} min={TERMINAL_FONT_SIZE.min} max={TERMINAL_FONT_SIZE.max}
          allowDecimal={false} clampBehavior="strict" suffix=" px" onChange={(value) => { if (typeof value === "number" && Number.isInteger(value)) setSize(value); }} />
      </div>
      <div className="pi-settings-row is-static">
        <span className="pi-settings-icon" aria-hidden="true"><IconTerminal2 size={16} stroke={1.7} /></span>
        <label className="pi-settings-title" htmlFor="setting-terminal-shell">默认 shell</label>
        <TextInput id="setting-terminal-shell" size="xs" w="min(50%, 240px)" placeholder={fallback ? "使用备用 shell" : "默认 bash"} spellCheck={false}
          value={shell} onChange={(event) => setShell(event.currentTarget.value)} />
      </div>
      <div className="pi-settings-row is-static">
        <span className="pi-settings-icon" aria-hidden="true"><IconTerminal2 size={16} stroke={1.7} /></span>
        <label className="pi-settings-title" htmlFor="setting-terminal-fallback-shell">备用 shell</label>
        <TextInput id="setting-terminal-fallback-shell" size="xs" w="min(50%, 240px)" placeholder="默认 bash" spellCheck={false}
          value={fallback} onChange={(event) => setFallback(event.currentTarget.value)} />
      </div>
    </div>
  </section>;
}
