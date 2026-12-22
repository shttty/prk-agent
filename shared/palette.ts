// The only place colours live. Each scheme is { tokens, scales }:
//   tokens — every --pi-* colour the hand-written CSS reads (written to CSS by theme.js's resolver as --pi-<name>);
//   scales — Mantine palettes (10 shades, light to dark). Mantine computes contrast from them in JS, so they must be
//            real colours; `accent` and `gray` back the virtual colours of the same name, `dark` is Mantine's dark scale.
// Swapping a theme = replacing this object; theme.js derives the rest (Mantine's variables, the --pi-* CSS variables).
// Text-bearing tokens must reach WCAG AA 4.5 on every surface.

/** Ten shades, light to dark: the shape Mantine takes for a colour. */
export type Scale = readonly [string, string, string, string, string, string, string, string, string, string];
export type Scheme = { tokens: Record<string, string>; scales: { accent: Scale; gray: Scale; dark?: Scale } };

export const palette: Record<"light" | "dark", Scheme> = {
  // Light (2026-12-10, Nord Light): Snow Storm surfaces under the Polar Night text of the dark scheme, Frost accent,
  // Aurora states deepened for AA; the warning splits into text (warn) and a brighter graphic (warn-mark).
  light: {
    tokens: {
      // surfaces
      "bg": "#FFFFFF",
      "sidebar": "#ECEFF4",
      "tree": "#FFFFFF",
      "sidebar-selected": "#FFFFFF",
      "sidebar-hover": "#E5E9F0",
      "sidebar-active": "#DCE2EB",
      "surface": "#FFFFFF",
      "surface-2": "#E5E9F0",
      "overlay": "rgb(255 255 255 / 86%)",
      "overlay-solid": "#FFFFFF",
      "bubble-user": "#EAEEF4",
      "hover": "rgb(94 129 172 / 11%)",
      "selected": "#D6E2F0",
      "scrim": "rgb(46 52 64 / 28%)",
      "scrim-soft": "rgb(46 52 64 / 14%)",
      // text
      "ink": "#2E3440",
      "ink-2": "#3B4252",
      "muted": "#4C566A",
      "faint": "#56607A",
      // lines
      "line": "#E1E6EE",
      "line-strong": "#CBD2DD",
      "track": "#E5E9F0",
      "card-line": "#DDE3EC",
      // accent
      "accent": "#5E81AC",
      "accent-strong": "#41618A",
      "accent-soft": "rgb(94 129 172 / 14%)",
      "accent-ring": "rgb(94 129 172 / 45%)",
      // states: warn is text (AA); warn-mark is the status dot / ring (3:1), bright amber that text could not be
      "ok": "#306332",
      "ok-ring": "rgb(48 99 50 / 45%)",
      "danger": "#93323D",
      "warn": "#9C4B26",
      "warn-mark": "#BF7A06",
      "background": "#88A9CF",
      "detached": "#A7B0BE",
      // code
      "code-bg": "#F2F4F8",
      "code-ink": "#2E3440",
      "code-inline-bg": "#E8ECF2",
      "term-selection": "#C9D7E8",
      "term-selection-inactive": "#D8E2EE",
      // effects
      "shadow": "0 1px 2px rgb(0 0 0 / 4%), 0 4px 12px -6px rgb(0 0 0 / 8%)",
      "shadow-overlay": "0 1px 3px rgb(0 0 0 / 5%), 0 10px 24px -10px rgb(0 0 0 / 14%)",
      "shadow-composer": "0 1px 3px rgb(0 0 0 / 8%), 0 8px 24px -8px rgb(0 0 0 / 22%)",
      "shimmer": "rgb(255 255 255 / 65%)",
      // syntax
      "syn-keyword": "#3F5F8C",
      "syn-number": "#86507F",
      "syn-string": "#46702D",
      "syn-string2": "#46702D",
      "syn-type": "#26696A",
      "syn-function": "#2C6680",
      "syn-property": "#9B3F48",
      "syn-operator": "#4C566A",
      "syn-comment": "#5F6A80",
      "syn-heading": "#3F5F8C",
      "syn-link": "#41618A",
      "syn-inserted": "#306332",
      "syn-deleted": "#93323D",
    },
    scales: {
      accent: ["#EEF2F7", "#DCE4EE", "#C2D0E1", "#A3B8D1", "#81A1C1", "#5E81AC", "#41618A", "#36506F", "#2B4058", "#203041"],
      gray: ["#F8F9FB", "#ECEFF4", "#E5E9F0", "#DCE2EB", "#CBD2DD", "#B4BDCB", "#8A94A6", "#6B7489", "#4C566A", "#2E3440"],
    },
  },
  // Dark (2026-10-17, "D"): Nord — Polar Night surfaces with the cards barely lighter than the canvas, parted by a faint
  // card line; Snow Storm text, Frost accent, Aurora states lightened for AA; code uses One Dark colours; comment
  // lightened to >= 5.5 on the tool card (check-tool-bodies floor), red to AA on code-bg.
  dark: {
    tokens: {
      // surfaces
      "bg": "#2E3440",
      "sidebar": "#2A2F3A",
      "tree": "#2E3440", // file-tree column + its collapsed rail (matches chat card bg)
      "sidebar-selected": "#3A4858",
      "sidebar-hover": "#30353F", // neutral fills of the session sidebar: hovered row, current row
      "sidebar-active": "#3A3F49",
      "surface": "#353C4A",
      "surface-2": "#3B4252",
      "overlay": "rgb(55 62 76 / 88%)",
      "overlay-solid": "#373E4C",
      "bubble-user": "#383E4A",
      "hover": "rgb(136 192 208 / 11%)",
      "selected": "#3A4858",
      "scrim": "rgb(20 23 30 / 50%)",
      "scrim-soft": "rgb(20 23 30 / 30%)",
      // text
      "ink": "#ECEFF4",
      "ink-2": "#E5E9F0",
      "muted": "#D8DEE9",
      "faint": "#B6BECC",
      // lines
      "line": "#3B4252",
      "line-strong": "#4C566A",
      "track": "#3B4252",
      "card-line": "#343A47",
      // accent
      "accent": "#88C0D0",
      "accent-strong": "#A5D2DE",
      "accent-soft": "rgb(136 192 208 / 15%)",
      "accent-ring": "rgb(136 192 208 / 50%)",
      // states
      "ok": "#AECA97",
      "ok-ring": "rgb(174 202 151 / 40%)",
      "danger": "#EFAEB3",
      "warn": "#EBCB8B",
      "warn-mark": "#EBCB8B",
      "background": "#6F8FAE",
      "detached": "#6E7787",
      // code
      "code-bg": "#272C36",
      "code-ink": "#D8DEE9",
      "code-inline-bg": "#3B4252",
      "term-selection": "#3F5868",
      "term-selection-inactive": "#3A4858",
      // effects
      "shadow": "0 1px 2px rgb(0 0 0 / 14%), 0 4px 12px -6px rgb(0 0 0 / 22%)",
      "shadow-overlay": "0 1px 3px rgb(0 0 0 / 18%), 0 10px 24px -10px rgb(0 0 0 / 32%)",
      "shadow-composer": "0 1px 2px rgb(0 0 0 / 22%), 0 6px 20px -6px rgb(0 0 0 / 40%)",
      "shimmer": "rgb(255 255 255 / 6%)",
      // syntax
      "syn-keyword": "#C678DD",
      "syn-number": "#D19A66",
      "syn-string": "#98C379",
      "syn-string2": "#56B6C2",
      "syn-type": "#E5C07B",
      "syn-function": "#61AFEF",
      "syn-property": "#E57F87",
      "syn-operator": "#56B6C2",
      "syn-comment": "#A6ADB9",
      "syn-heading": "#E57F87",
      "syn-link": "#61AFEF",
      "syn-inserted": "#98C379",
      "syn-deleted": "#EA838B",
    },
    scales: {
      accent: ["#E6F3F6", "#CBE6EC", "#B0D9E2", "#9ACDD9", "#88C0D0", "#6FA9BB", "#5E92A6", "#4E7A8C", "#3E6272", "#2F4A57"],
      gray: ["#ECEFF4", "#E5E9F0", "#D8DEE9", "#B8C0CE", "#98A2B3", "#7B879B", "#616E88", "#4C566A", "#434C5E", "#3B4252"],
      dark: ["#ECEFF4", "#D8DEE9", "#A7B0C0", "#7B879B", "#4C566A", "#434C5E", "#3B4252", "#2E3440", "#272C36", "#20242C"],
    },
  },
};

// Scheme-independent hues for Mantine components that ask for blue / green / violet by name.
export const hues: Record<"blue" | "green" | "violet", Scale> = {
  blue: ["#EAF2F4", "#D3E3E8", "#AFCBD4", "#86AFBD", "#6297A8", "#4A8296", "#3D6F82", "#325B6B", "#274855", "#1C3540"],
  green: ["#EEF4EF", "#DCE8DE", "#BFD5C4", "#A1C0A9", "#86AD91", "#6E9A7B", "#5C8569", "#4B6E57", "#3B5745", "#2B4033"],
  violet: ["#F4EFF4", "#E7DDE8", "#D2C0D4", "#BCA1BF", "#A886AC", "#966F9A", "#7F5C83", "#684B6B", "#523B55", "#3C2B3E"],
};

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
