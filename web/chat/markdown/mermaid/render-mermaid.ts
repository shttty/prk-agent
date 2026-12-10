import type { Mermaid } from "mermaid";
import type { VisualThemeSnapshot } from "../visual/visual-theme-types.ts";
import { buildMermaidTheme } from "./build-mermaid-theme.ts";

export type MermaidRenderOutput = { id: string; svg: string };

let mermaidLoader: Promise<Mermaid> | null = null;
let renderQueue: Promise<unknown> = Promise.resolve();
let appliedThemeKey = "";
let renderCount = 0;

function loadMermaid(): Promise<Mermaid> {
  mermaidLoader ??= import("mermaid").then((module) => module.default);
  return mermaidLoader;
}

/** Lazily loads Mermaid and renders one diagram serially under strict security and active theme tokens. */
export function renderMermaid(code: string, theme: VisualThemeSnapshot, signal?: AbortSignal): Promise<MermaidRenderOutput> {
  const run = async (): Promise<MermaidRenderOutput> => {
    if (signal?.aborted) throw new DOMException("Aborted", "AbortError");
    const mermaid = await loadMermaid();
    if (signal?.aborted) throw new DOMException("Aborted", "AbortError");
    if (appliedThemeKey !== theme.key) {
      mermaid.initialize(buildMermaidTheme(theme));
      appliedThemeKey = theme.key;
    }
    const id = `pi-mermaid-${++renderCount}`;
    const { svg } = await mermaid.render(id, code);
    if (signal?.aborted) throw new DOMException("Aborted", "AbortError");
    return { id, svg };
  };
  const next = renderQueue.then(run, run);
  renderQueue = next.catch(() => undefined);
  return next;
}
