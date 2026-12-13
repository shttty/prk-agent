import type { IMarker, Terminal } from "@xterm/xterm";
import type { Segment } from "../../../chat/code/code-types.ts";
import { connectHighlighter } from "../../../chat/code/connect-highlighter.ts";
import { opaqueHex } from "../opaque-hex.ts";
import { foregroundRuns, type Run, type ScreenLine } from "./foreground-runs.ts";
import "../../../chat/code/log/log.css";

export function highlightViewport(term: Terminal) {
  const tokens = new Map<string, Segment[]>();
  const pending = new Map<ReturnType<typeof connectHighlighter>, string[]>();
  const colors = new Map<string, string | undefined>();
  const painted = new Map<IMarker, { runs: Run[]; dispose: () => void }>();
  let theme = term.options.theme;
  let frame = 0;

  function schedule() {
    if (!frame) frame = requestAnimationFrame(refresh);
  }

  function refresh() {
    frame = 0;
    if (!term.element?.isConnected) return;
    const buffer = term.buffer.active;
    const lines: ScreenLine[] = [];
    for (let row = buffer.viewportY; row < buffer.viewportY + term.rows; row++) {
      const line = buffer.getLine(row);
      if (!line) break;
      const part = line.translateToString(true);
      let current = line.isWrapped ? lines.at(-1) : undefined;
      if (!current) {
        current = { text: "", parts: [] };
        lines.push(current);
      }
      current.parts.push({ row, line, length: part.length });
      current.text += part;
    }
    tokenize(new Set(lines.map(line => line.text).filter(Boolean)));
    const rows = new Map<number, Run[]>();
    const cell = buffer.getNullCell();
    for (const line of lines) {
      const segments = tokens.get(line.text);
      if (segments?.some(([, name]) => name)) foregroundRuns(line, segments, cell, colorOf, rows);
    }
    for (const [marker, { runs, dispose }] of painted) {
      const next = rows.get(marker.line);
      if (!marker.isDisposed && next && sameRuns(runs, next)) rows.delete(marker.line);
      else {
        painted.delete(marker);
        dispose();
      }
    }
    for (const [row, runs] of rows) {
      // 6.1.0-beta.340 registers on the active buffer, including alternate, despite the declarations. Recheck on upgrade.
      const marker = term.registerMarker(row - buffer.baseY - buffer.cursorY);
      const decorations = runs.map(run => term.registerDecoration({ marker, ...run }));
      painted.set(marker, { runs, dispose() {
        // Disposing the marker first changes its line to -1 before xterm removes the indexed decorations.
        for (const decoration of decorations) decoration?.dispose();
        marker.dispose();
      } });
    }
  }

  // Log grammar is line-local. Replies never carry row coordinates: remap against live cells even for identical text.
  function tokenize(visible: Set<string>) {
    for (const text of tokens.keys()) if (!visible.has(text)) tokens.delete(text);
    const missing = new Set(visible);
    for (const text of tokens.keys()) missing.delete(text);
    for (const [request, texts] of pending) {
      if (!texts.some(text => visible.has(text))) {
        request.close();
        pending.delete(request);
      } else for (const text of texts) missing.delete(text);
    }
    if (!missing.size) return;
    const texts = [...missing];
    const request = connectHighlighter(reply => {
      pending.delete(request);
      if ("log" in reply) {
        for (const [i, text] of texts.entries()) tokens.set(text, reply.log[i] ?? []);
        schedule();
      }
    });
    pending.set(request, texts);
    request.send({ log: texts.join("\n") });
  }

  function colorOf(name: string) {
    if (!name || name === "pi-git-path") return undefined;
    if (!colors.has(name)) {
      const probe = document.createElement("span");
      probe.hidden = true;
      probe.className = name;
      term.element?.append(probe);
      colors.set(name, opaqueHex(getComputedStyle(probe).color));
      probe.remove();
    }
    return colors.get(name);
  }

  function clear() {
    for (const request of pending.keys()) request.close();
    pending.clear();
    tokens.clear();
    for (const row of painted.values()) row.dispose();
    painted.clear();
  }

  const listeners = [
    // Drop stale foreground before xterm paints a CR rewrite, including same-text SGR changes.
    term.onWriteParsed(() => {
      if (!painted.size) return schedule();
      cancelAnimationFrame(frame);
      refresh();
    }),
    term.onScroll(schedule),
    term.onResize(schedule),
    term.buffer.onBufferChange(() => {
      clear();
      schedule();
    }),
    // Registering or removing decorations itself causes a render.
    term.onRender(() => {
      if (theme !== term.options.theme) {
        theme = term.options.theme;
        colors.clear();
        schedule();
      }
    }),
  ];
  return () => {
    for (const listener of listeners) listener.dispose();
    cancelAnimationFrame(frame);
    clear();
  };
}

function sameRuns(a: Run[], b: Run[]) {
  return a.length === b.length && a.every(({ x, width, foregroundColor }, index) => {
    const run = b[index];
    return run && x === run.x && width === run.width && foregroundColor === run.foregroundColor;
  });
}
