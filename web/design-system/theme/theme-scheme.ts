import type { ThemeEntry } from "../../../src/gateway/wire/web-types.ts";
import { palette, type Scheme } from "../../../shared/palette.ts";
import { builtinSchemes } from "../../../shared/themes.ts";

/** The palette a theme draws on: its own for a built-in theme; an imported theme falls back to its mode's default. */
export function themeScheme(theme: ThemeEntry): Scheme {
  return builtinSchemes.find((entry) => entry.id === theme.id)?.scheme ?? palette[theme.mode];
}
