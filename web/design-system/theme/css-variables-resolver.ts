import type { CSSVariablesResolver } from "@mantine/core";
import type { ThemeEntry } from "../../../src/gateway/wire/web-types.ts";
import { schemeVariables } from "./scheme-variables.ts";
import { themeScheme } from "./theme-scheme.ts";

/** The chosen light theme fills Mantine's light slot and the chosen dark theme its dark slot, so switching the colour
 * scheme (system, toggle or settings) swaps between the two without forgetting either. */
export function cssVariablesResolver(light: ThemeEntry, dark: ThemeEntry): CSSVariablesResolver {
  return () => ({ variables: {}, light: themeVariables(light), dark: themeVariables(dark) });
}

/** An imported theme writes its tokens over its mode's default palette, and Mantine's accent variants follow its tokens. */
function themeVariables(theme: ThemeEntry): Record<string, string> {
  const variables = schemeVariables(themeScheme(theme).tokens);
  if (theme.builtin) return variables;
  return {
    ...variables,
    ...theme.tokens,
    "--mantine-color-accent-filled": "var(--pi-accent)",
    "--mantine-color-accent-filled-hover": "var(--pi-accent-strong)",
    "--mantine-color-accent-light": "var(--pi-accent-soft)",
    "--mantine-color-accent-light-hover": "var(--pi-accent-soft)",
    "--mantine-color-accent-light-color": "var(--pi-accent-strong)",
    "--mantine-color-accent-outline": "var(--pi-accent-strong)",
    "--mantine-color-accent-outline-hover": "var(--pi-accent-soft)",
  };
}
