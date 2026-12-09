import type { Scheme } from "./palette.ts";

// One Light (2026-12-10): Atom One Light's neutral greys, charcoal text and blue accent; syntax colours deepened a step
// so each reaches AA on the code background. Same token set as palette.light.
export const oneLight: Scheme = {
  tokens: {
    // surfaces
    "bg": "#FAFAFA",
    "sidebar": "#F0F0F1",
    "tree": "#FAFAFA",
    "sidebar-selected": "#FFFFFF",
    "sidebar-hover": "#E8E8EA",
    "sidebar-active": "#E1E1E4",
    "surface": "#FFFFFF",
    "surface-2": "#E8E8EA",
    "overlay": "rgb(255 255 255 / 86%)",
    "overlay-solid": "#FFFFFF",
    "bubble-user": "#EDEDEF",
    "hover": "rgb(64 120 242 / 9%)",
    "selected": "#DCE6FB",
    "scrim": "rgb(56 58 66 / 28%)",
    "scrim-soft": "rgb(56 58 66 / 14%)",
    // text
    "ink": "#383A42",
    "ink-2": "#474A54",
    "muted": "#4F525E",
    "faint": "#5C5F6A",
    // lines
    "line": "#E5E5E6",
    "line-strong": "#D3D3D6",
    "track": "#E8E8EA",
    "card-line": "#E3E3E5",
    // accent
    "accent": "#4078F2",
    "accent-strong": "#2556C4",
    "accent-soft": "rgb(64 120 242 / 12%)",
    "accent-ring": "rgb(64 120 242 / 45%)",
    // states: warn is text (AA); warn-mark is the status dot / ring (3:1), bright amber that text could not be
    "ok": "#19641F",
    "ok-ring": "rgb(25 100 31 / 45%)",
    "danger": "#A41F13",
    "warn": "#9E4708",
    "warn-mark": "#BF7A06",
    "background": "#86ADE8",
    "detached": "#A6A7AD",
    // code
    "code-bg": "#F2F2F3",
    "code-ink": "#383A42",
    "code-inline-bg": "#E8E8EA",
    "term-selection": "#CFDCF8",
    "term-selection-inactive": "#DFE6F6",
    // effects
      "shadow": "0 1px 2px rgb(0 0 0 / 4%), 0 4px 12px -6px rgb(0 0 0 / 8%)",
      "shadow-overlay": "0 1px 3px rgb(0 0 0 / 5%), 0 10px 24px -10px rgb(0 0 0 / 14%)",
      "shadow-composer": "0 1px 3px rgb(0 0 0 / 8%), 0 8px 24px -8px rgb(0 0 0 / 22%)",
      "shimmer": "rgb(255 255 255 / 65%)",
    // syntax
    "syn-keyword": "#9B2399",
    "syn-number": "#8A5F00",
    "syn-string": "#3A7A39",
    "syn-string2": "#0A6C96",
    "syn-type": "#A35400",
    "syn-function": "#2A5FCF",
    "syn-property": "#B83A2E",
    "syn-operator": "#0A6C96",
    "syn-comment": "#6A6C75",
    "syn-heading": "#B83A2E",
    "syn-link": "#2556C4",
    "syn-inserted": "#19641F",
    "syn-deleted": "#A41F13",
  },
  scales: {
    accent: ["#ECF2FE", "#D6E3FD", "#B3CBFB", "#8AAEF8", "#6393F5", "#4078F2", "#2556C4", "#1E46A0", "#18387F", "#122A60"],
    gray: ["#FAFAFA", "#F0F0F1", "#E8E8EA", "#E1E1E4", "#D3D3D6", "#BDBEC2", "#9A9CA3", "#696C77", "#4F525E", "#383A42"],
  },
};
