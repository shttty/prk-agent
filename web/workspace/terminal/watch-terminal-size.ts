import type { Terminal } from "@xterm/xterm";
import { measurable } from "./measurable.ts";

export function watchTerminalSize(terminal: Terminal, element: HTMLElement, send: (frame: object) => boolean) {
  let sized = "";
  let timer = 0;
  const update = () => {
    timer = 0;
    const { rows, cols } = terminal;
    const key = `${rows}x${cols}`;
    if (key === sized || !rows || !cols || !measurable(element)) return;
    if (send({ type: "resize", rows, cols })) sized = key;
  };
  const resize = terminal.onResize(() => { if (!timer) timer = window.setTimeout(update, 120); });
  return {
    sync() { window.clearTimeout(timer); sized = ""; update(); },
    dispose() { window.clearTimeout(timer); resize.dispose(); },
  };
}
