import type { VisualThemeSnapshot, VisualThemeTokens } from "./visual-theme-types.ts";

const LIGHT_FALLBACK: VisualThemeTokens = {
  bg: "#FFFFFF",
  surface: "#FFFFFF",
  surface2: "#E5E9F0",
  codeBg: "#F2F4F8",
  selected: "#D6E2F0",
  hover: "rgb(94 129 172 / 11%)",
  ink: "#2E3440",
  ink2: "#3B4252",
  muted: "#4C566A",
  faint: "#56607A",
  line: "#E1E6EE",
  lineStrong: "#CBD2DD",
  cardLine: "#DDE3EC",
  accent: "#5E81AC",
  accentStrong: "#41618A",
  accentSoft: "rgb(94 129 172 / 14%)",
  ok: "#306332",
  warn: "#9C4B26",
  danger: "#93323D",
  radiusSm: "9px",
  radius: "13px",
  radiusPill: "999px",
  synKeyword: "#3F5F8C",
  synNumber: "#86507F",
  synString: "#46702D",
  synType: "#26696A",
  synFunction: "#2C6680",
  synProperty: "#9B3F48",
};

const DARK_FALLBACK: VisualThemeTokens = {
  bg: "#2E3440",
  surface: "#353C4A",
  surface2: "#3B4252",
  codeBg: "#272C36",
  selected: "#3A4858",
  hover: "rgb(136 192 208 / 11%)",
  ink: "#ECEFF4",
  ink2: "#E5E9F0",
  muted: "#D8DEE9",
  faint: "#B6BECC",
  line: "#3B4252",
  lineStrong: "#4C566A",
  cardLine: "#343A47",
  accent: "#88C0D0",
  accentStrong: "#A5D2DE",
  accentSoft: "rgb(136 192 208 / 15%)",
  ok: "#AECA97",
  warn: "#EBCB8B",
  danger: "#EFAEB3",
  radiusSm: "9px",
  radius: "13px",
  radiusPill: "999px",
  synKeyword: "#C678DD",
  synNumber: "#D19A66",
  synString: "#98C379",
  synType: "#E5C07B",
  synFunction: "#61AFEF",
  synProperty: "#E57F87",
};

const DEFAULT_UI_FONT = "\"Figtree Variable\", \"Noto Sans SC Variable\", sans-serif";
const DEFAULT_MONO_FONT = "\"PRK Maple Mono Code\", \"Noto Sans SC Variable\", monospace";

const TOKEN_VARS: ReadonlyArray<readonly [keyof VisualThemeTokens, string]> = [
  ["bg", "--pi-bg"],
  ["surface", "--pi-surface"],
  ["surface2", "--pi-surface-2"],
  ["codeBg", "--pi-code-bg"],
  ["selected", "--pi-selected"],
  ["hover", "--pi-hover"],
  ["ink", "--pi-ink"],
  ["ink2", "--pi-ink-2"],
  ["muted", "--pi-muted"],
  ["faint", "--pi-faint"],
  ["line", "--pi-line"],
  ["lineStrong", "--pi-line-strong"],
  ["cardLine", "--pi-card-line"],
  ["accent", "--pi-accent"],
  ["accentStrong", "--pi-accent-strong"],
  ["accentSoft", "--pi-accent-soft"],
  ["ok", "--pi-ok"],
  ["warn", "--pi-warn"],
  ["danger", "--pi-danger"],
  ["radiusSm", "--pi-radius-sm"],
  ["radius", "--pi-radius"],
  ["radiusPill", "--pi-radius-pill"],
  ["synKeyword", "--pi-syn-keyword"],
  ["synNumber", "--pi-syn-number"],
  ["synString", "--pi-syn-string"],
  ["synType", "--pi-syn-type"],
  ["synFunction", "--pi-syn-function"],
  ["synProperty", "--pi-syn-property"],
];

/** Reads the currently applied PRK `--pi-*` CSS variables for diagrams and sandboxed HTML previews. */
export function readVisualTheme(scheme: "light" | "dark", themeId: string): VisualThemeSnapshot {
  const fallback = scheme === "dark" ? DARK_FALLBACK : LIGHT_FALLBACK;
  const style = typeof document === "undefined" ? null : window.getComputedStyle(document.documentElement);
  const read = (cssVar: string, backup: string) => style?.getPropertyValue(cssVar).trim() || backup;
  const tokens = { ...fallback };
  for (const [key, cssVar] of TOKEN_VARS) tokens[key] = read(cssVar, fallback[key]);
  const fontUi = read("--pi-font-ui", DEFAULT_UI_FONT);
  const fontMono = read("--pi-font-mono", DEFAULT_MONO_FONT);
  const key = [scheme, themeId, fontUi, fontMono, ...TOKEN_VARS.map(([key]) => tokens[key])].join("|");
  return { key, scheme, darkMode: scheme === "dark", fontUi, fontMono, tokens };
}
