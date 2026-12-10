import type { VisualThemeSnapshot } from "../visual/visual-theme-types.ts";

const UI_FALLBACK = 'system-ui, -apple-system, "PingFang SC", "Noto Sans CJK SC", "Microsoft YaHei", sans-serif';
const MONO_FALLBACK = 'ui-monospace, "SFMono-Regular", "Noto Sans Mono CJK SC", monospace';

/** Produces the `--pi-*` CSS variable map shared by initial HTML preview rendering and live `postMessage` theme sync. */
export function buildPreviewThemeVars(theme: VisualThemeSnapshot): Record<string, string> {
  const { tokens: t } = theme;
  return {
    "--pi-bg": t.bg,
    "--pi-surface": t.surface,
    "--pi-surface-2": t.surface2,
    "--pi-code-bg": t.codeBg,
    "--pi-selected": t.selected,
    "--pi-hover": t.hover,
    "--pi-ink": t.ink,
    "--pi-ink-2": t.ink2,
    "--pi-muted": t.muted,
    "--pi-faint": t.faint,
    "--pi-line": t.line,
    "--pi-line-strong": t.lineStrong,
    "--pi-card-line": t.cardLine,
    "--pi-accent": t.accent,
    "--pi-accent-strong": t.accentStrong,
    "--pi-accent-soft": t.accentSoft,
    "--pi-ok": t.ok,
    "--pi-warn": t.warn,
    "--pi-danger": t.danger,
    "--pi-radius-sm": t.radiusSm,
    "--pi-radius": t.radius,
    "--pi-radius-pill": t.radiusPill,
    "--pi-font-ui": `${theme.fontUi}, ${UI_FALLBACK}`,
    "--pi-font-mono": `${theme.fontMono}, ${MONO_FALLBACK}`,
  };
}
