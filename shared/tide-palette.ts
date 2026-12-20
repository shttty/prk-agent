import { palette, type Scheme } from "./palette.ts";

/** Tide keeps the built-in syntax and terminal palettes. Light state colours are deepened for small text on tinted diffs. */
export const tide: Record<"light" | "dark", Scheme> = {
  light: {
    tokens: {
      ...palette.light.tokens,
      bg: "#FAFCFE", sidebar: "#EAF0F6", tree: "#F3F7FB",
      "sidebar-selected": "#DCE8F1", "sidebar-hover": "#DEE8F0", "sidebar-active": "#D5E3ED",
      surface: "#FFFFFF", "surface-2": "#DCE8F1", overlay: "rgb(246 250 252 / 94%)", "overlay-solid": "#F6FAFC",
      "bubble-user": "#E0EDF4", hover: "#5D89A414", selected: "#D8E7F0",
      ink: "#202F40", "ink-2": "#304154", muted: "#50657A", faint: "#51667B",
      line: "#57789022", "line-strong": "#46697934", track: "#C5D1DF", "card-line": "#7799AC55",
      accent: "#358AA7", "accent-strong": "#14637B", "accent-soft": "#4583A21C", "accent-ring": "#5797B085",
      ok: "#315F35", "ok-ring": "#41774370", danger: "#963140", warn: "#905424", "warn-mark": "#AC6910",
      "code-bg": "#E7F0FA", "code-ink": "#202F40", "code-inline-bg": "#E4EFF6",
      "syn-comment": "#54647C", "syn-inserted": "#315F35", "syn-deleted": "#963140",
      "shadow-overlay": "0 14px 50px -12px #2F485C26", "shadow-composer": "0 8px 28px -9px #29426426",
    },
    scales: {
      accent: ["#EDF7FA", "#DAEDF4", "#B3DDE9", "#83C3D6", "#57A6C1", "#358AA7", "#14637B", "#125369", "#103F52", "#0E3141"],
      gray: ["#FAFCFE", "#EAF0F6", "#DCE8F1", "#C5D1DF", "#A4B4C4", "#879DB3", "#6C879F", "#53697E", "#304154", "#202F40"],
    },
  },
  dark: {
    tokens: {
      ...palette.dark.tokens,
      bg: "#222A38", sidebar: "#1B2330", tree: "#212B3A",
      "sidebar-selected": "#324353", "sidebar-hover": "#252F3E", "sidebar-active": "#2B3847",
      surface: "#2E3A4A", "surface-2": "#303C4D", overlay: "rgb(43 54 71 / 94%)", "overlay-solid": "#2B3647",
      "bubble-user": "#324353", hover: "#AAC6DE12", selected: "#324353",
      ink: "#E8EDF5", "ink-2": "#DBE2ED", muted: "#A4B4C8", faint: "#9FB0C3",
      line: "#B4CDE21C", "line-strong": "#AECDE32A", track: "#141C28", "card-line": "#9FBED337",
      accent: "#A3D9E8", "accent-strong": "#ACDAE6", "accent-soft": "#B5D4F218", "accent-ring": "#6FA9C680",
      ok: "#AED29C", "ok-ring": "#AED29C66", danger: "#F3B0B9", warn: "#E7C080", "warn-mark": "#E7C080",
      "code-bg": "#161E2B", "code-ink": "#DBE2ED", "code-inline-bg": "#303C4D",
      "shadow-overlay": "0 4px 10px -5px #111D2B25, 0 18px 48px -13px #0E162438", "shadow-composer": "0 8px 32px -9px #0B142443",
    },
    scales: {
      accent: ["#EAF8FB", "#D4EFF6", "#BCE5EC", "#ACDAE6", "#A3D9E8", "#78B7CB", "#5899B3", "#44849E", "#326680", "#284D61"],
      gray: ["#E8EDF5", "#DBE2ED", "#B7C1D1", "#9EAEC1", "#8C9BB1", "#738397", "#526477", "#405166", "#324353", "#303C4D"],
      dark: ["#E8EDF5", "#DBE2ED", "#B7C1D1", "#8C9BB1", "#526477", "#405166", "#303C4D", "#222A38", "#1B2330", "#141C28"],
    },
  },
};
