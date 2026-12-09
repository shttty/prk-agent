import type { MantineColorsTuple } from "@mantine/core";
import type { ThemeEntry } from "../../../src/gateway/wire/web-types.ts";
import { themeScheme } from "./theme-scheme.ts";

/** The Mantine scales behind the `accent` and `gray` virtual colours, one pair per scheme slot. */
export function themeColors(light: ThemeEntry, dark: ThemeEntry): Record<string, MantineColorsTuple> {
  return { lightAccent: accent(light), lightGray: themeScheme(light).scales.gray, darkAccent: accent(dark), darkGray: themeScheme(dark).scales.gray };
}

/** A built-in theme brings its own scale; an imported one replaces shade 4 (dark primary) and 6 (light primary) of its mode's scale. */
function accent(theme: ThemeEntry): MantineColorsTuple {
  const scale = themeScheme(theme).scales.accent;
  if (theme.builtin) return scale;
  const [s0, s1, s2, s3, , s5, , s7, s8, s9] = scale;
  return [s0, s1, s2, s3, theme.tokens["--pi-accent"] ?? scale[4], s5, theme.tokens["--pi-accent-strong"] ?? scale[6], s7, s8, s9];
}
