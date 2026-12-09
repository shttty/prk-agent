import { createContext, useContext, type Dispatch, type SetStateAction } from "react";
import type { ThemeEntry, ThemeLibrary, ThemeMode } from "../../../src/gateway/wire/web-types.ts";

/** The Gateway call the provider makes; settings pages call the other /themes/* routes on the same `api`. */
export type ThemeApi = { post: (path: "/themes/list") => Promise<ThemeLibrary> };

export type ThemeLibraryState = {
  api: ThemeApi;
  themes: ThemeEntry[];
  setThemes: Dispatch<SetStateAction<ThemeEntry[]>>;
  /** The saved choice per mode, which may name a theme not loaded yet or deleted elsewhere. */
  ids: Record<ThemeMode, string>;
  /** The theme each mode shows: the saved one when present, else that mode's default built-in theme. */
  chosen: Record<ThemeMode, ThemeEntry>;
  choose: (mode: ThemeMode, id: string) => void;
  refresh: () => Promise<void>;
  error: string;
};

export const ThemeLibraryContext = createContext<ThemeLibraryState | null>(null);

export const useThemeLibrary = () => useContext(ThemeLibraryContext);
