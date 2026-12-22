import { MantineProvider, type CSSVariablesResolver, type MantineThemeOverride } from "@mantine/core";
import { useLocalStorage } from "@mantine/hooks";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import type { ThemeEntry, ThemeMode } from "../../../src/gateway/wire/web-types.ts";
import { builtinThemes, defaultThemes } from "../../../shared/themes.ts";
import { useDocumentMotion } from "../motion/use-document-motion.ts";
import { colorSchemeStorage } from "./color-scheme-storage.ts";
import { cssVariablesResolver } from "./css-variables-resolver.ts";
import { theme } from "./mantine-theme.ts";
import { motionComponents } from "./motion-components.ts";
import { themeColors } from "./theme-colors.ts";
import { ThemeLibraryContext, type ThemeApi } from "./use-theme-library.ts";

type ThemeProviderProps = { api: ThemeApi; children: ReactNode };
type Appearance = { theme: MantineThemeOverride; resolver: CSSVariablesResolver };

const builtinIds = new Set(builtinThemes.map(({ id }) => id));

export default function ThemeProvider({ api, children }: ThemeProviderProps) {
  const [lightId, setLightId] = useLocalStorage<string>({ key: "pi-session-light-theme", defaultValue: defaultThemes.light.id, getInitialValueInEffect: false });
  const [darkId, setDarkId] = useLocalStorage<string>({ key: "pi-session-dark-theme", defaultValue: defaultThemes.dark.id, getInitialValueInEffect: false });
  const [gatewayThemes, setThemes] = useState<ThemeEntry[]>([]);
  const themes = useMemo(() => [
    ...builtinThemes,
    ...gatewayThemes.filter((entry) => !entry.builtin && !builtinIds.has(entry.id)),
  ], [gatewayThemes]);
  const [error, setError] = useState("");
  const refresh = useCallback(async () => {
    try { const result = await api.post("/themes/list"); setThemes(result.themes); setError(""); }
    catch (failure) { setError(failure instanceof Error ? failure.message : String(failure)); }
  }, [api]);
  const imported = [lightId, darkId].some((id) => !builtinIds.has(id));
  useEffect(() => { if (imported) void refresh(); }, [imported, refresh]);
  const ids = useMemo(() => ({ light: lightId, dark: darkId }), [lightId, darkId]);
  const chosen = useMemo(() => ({ light: shown(themes, "light", lightId), dark: shown(themes, "dark", darkId) }), [themes, lightId, darkId]);
  const choose = useCallback((mode: ThemeMode, id: string) => (mode === "light" ? setLightId : setDarkId)(id), [setLightId, setDarkId]);
  const noAnimation = useDocumentMotion();
  const appearance = useMemo<Appearance>(() => ({
    theme: { ...theme, respectReducedMotion: true, colors: { ...theme.colors, ...themeColors(chosen.light, chosen.dark) }, components: { ...theme.components, ...motionComponents(noAnimation) } },
    resolver: cssVariablesResolver(chosen.light, chosen.dark),
  }), [chosen, noAnimation]);
  return <ThemeLibraryContext.Provider value={{ api, themes, setThemes, ids, chosen, choose, refresh, error }}>
    <MantineProvider theme={appearance.theme} cssVariablesResolver={appearance.resolver} colorSchemeManager={colorSchemeStorage} defaultColorScheme="auto">
      {children}
    </MantineProvider>
  </ThemeLibraryContext.Provider>;
}

/** The saved theme of a mode when it is loaded, else the mode's default built-in theme. */
function shown(themes: ThemeEntry[], mode: ThemeMode, id: string): ThemeEntry {
  return themes.find((entry) => entry.id === id && entry.mode === mode) ?? defaultThemes[mode];
}
