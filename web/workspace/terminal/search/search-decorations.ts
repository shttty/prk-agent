import type { ISearchDecorationOptions } from "@xterm/addon-search";
import { css } from "../read-css.ts";
import { opaqueHex } from "../opaque-hex.ts";

/** Search highlight colours from the page theme: matches in the inactive selection colour, the current one in the
 * selection colour with an accent border. */
export function searchDecorations(element: Element): ISearchDecorationOptions {
  const accent = css(element, "--pi-accent");
  return {
    matchBackground: opaqueHex(css(element, "--pi-term-selection-inactive")),
    matchOverviewRuler: accent,
    activeMatchBackground: opaqueHex(css(element, "--pi-term-selection")),
    activeMatchBorder: accent,
    activeMatchColorOverviewRuler: accent,
  };
}
