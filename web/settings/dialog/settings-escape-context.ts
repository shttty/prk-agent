import { createContext } from "react";

/**
 * Lets a dialog opened over the settings dialog hold its Escape: Mantine's modals each close on a window-level Escape
 * listener (capture phase), so a nested dialog cannot stop the key from reaching the settings dialog under it.
 * The settings dialog closes on Escape again once nothing holds it.
 */
export const SettingsEscapeHold = createContext<(held: boolean) => void>(() => undefined);
