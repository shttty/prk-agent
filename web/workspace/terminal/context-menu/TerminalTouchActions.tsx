import { Box, Button, Group } from "@mantine/core";
import type { Terminal } from "@xterm/xterm";
import { useEffect, useRef, useState, type PointerEvent, type RefObject } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";

type TerminalTouchActionsProps = {
  term: RefObject<Terminal | null>;
  host: RefObject<HTMLDivElement | null>;
  writable: boolean;
  act: (action: "copy" | "paste") => void;
};

export function TerminalTouchActions({ term, host, writable, act }: TerminalTouchActionsProps) {
  const { t } = useTranslation();
  const [surface, setSurface] = useState<HTMLDivElement | null>(null);
  const [selected, setSelected] = useState(false);
  const anchor = useRef(0);
  useEffect(() => {
    const terminal = term.current;
    if (!terminal) return;
    const update = () => setSelected(terminal.hasSelection());
    update();
    const listener = terminal.onSelectionChange(update);
    return () => listener.dispose();
  }, [term]);

  function drag(event: PointerEvent<HTMLDivElement>) {
    const terminal = term.current;
    const screen = terminal?.screenElement?.getBoundingClientRect();
    if (!event.isPrimary || !terminal || !screen) return;
    const { cols, rows, buffer } = terminal;
    const x = Math.max(0, Math.min(cols - 1, Math.floor((event.clientX - screen.left) * cols / screen.width)));
    const y = buffer.active.viewportY + Math.max(0, Math.min(rows - 1, Math.floor((event.clientY - screen.top) * rows / screen.height)));
    const cell = buffer.active.getLine(y)?.getCell(x);
    const index = y * cols + x - (cell?.getWidth() === 0 ? 1 : 0);
    if (event.type === "pointerdown") {
      event.currentTarget.setPointerCapture(event.pointerId);
      anchor.current = index;
    } else if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
    const first = Math.min(anchor.current, index);
    const last = Math.max(anchor.current, index);
    const width = buffer.active.getLine(Math.floor(last / cols))?.getCell(last % cols)?.getWidth() || 1;
    terminal.select(first % cols, Math.floor(first / cols), last - first + width);
  }

  return <Group grow wrap="nowrap" gap={4} px={4} py={2}>
    <Button h={40} size="xs" variant={surface ? "light" : "subtle"} data-action="terminal-select" aria-pressed={!!surface}
      onClick={() => setSurface(surface ? null : host.current)}>{surface ? t("terminal.touch.done") : t("terminal.touch.select")}</Button>
    <Button h={40} size="xs" variant="subtle" data-action="terminal-copy" disabled={!selected}
      onClick={() => { setSurface(null); act("copy"); }}>{t("terminal.touch.copy")}</Button>
    <Button h={40} size="xs" variant="subtle" data-action="terminal-paste" disabled={!writable}
      onClick={() => { setSurface(null); act("paste"); }}>{t("terminal.touch.paste")}</Button>
    {/* Cover only the xterm host while selecting; elsewhere xterm owns touch scrolling. */}
    {surface && createPortal(<Box pos="absolute" style={{ inset: 0, zIndex: "var(--pi-z-raised)", touchAction: "none", userSelect: "none" }}
      onContextMenu={(event) => event.preventDefault()} onPointerDown={drag} onPointerMove={drag} />, surface)}
  </Group>;
}
