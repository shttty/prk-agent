import { useEffect, useState } from "react";
import { useComputedColorScheme } from "@mantine/core";
import { useThemeLibrary } from "../../../design-system/theme/use-theme-library.ts";
import { readVisualTheme } from "./read-visual-theme.ts";
import type { VisualThemeSnapshot } from "./visual-theme-types.ts";

/** Tracks active PRK `--pi-*` CSS tokens across light/dark switches and theme library changes. */
export function useVisualTheme(): VisualThemeSnapshot {
  const scheme = useComputedColorScheme("light");
  const library = useThemeLibrary();
  const themeId = library?.chosen[scheme].id ?? "";
  const [snapshot, setSnapshot] = useState<VisualThemeSnapshot>(() => readVisualTheme(scheme, themeId));

  useEffect(() => {
    const sync = () => {
      const next = readVisualTheme(scheme, themeId);
      setSnapshot((current) => current.key === next.key ? current : next);
    };
    sync();
    // Mantine commits theme style tags on the same frame as scheme/theme changes; re-read once after commit.
    const frame = window.requestAnimationFrame(sync);
    const observer = new MutationObserver(sync);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-mantine-color-scheme", "style"] });
    return () => {
      window.cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [scheme, themeId]);

  return snapshot;
}
