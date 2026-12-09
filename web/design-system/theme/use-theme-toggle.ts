import { useMantineColorScheme } from "@mantine/core";

// Light/dark toggle: only flips the colour scheme; the chosen light and dark themes stay. Called by the control that
// shows the toggle (Mantine's toggle changes identity on every render, so it is not passed down as a prop).
export function useThemeToggle(): () => void {
  const { toggleColorScheme } = useMantineColorScheme();
  return () => toggleColorScheme();
}
