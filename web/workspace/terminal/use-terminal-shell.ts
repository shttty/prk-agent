import { useLocalStorage } from "@mantine/hooks";

export function useTerminalShell(key: "pi-terminal-shell" | "pi-terminal-fallback-shell") {
  return useLocalStorage({ key, defaultValue: "", getInitialValueInEffect: false, serialize: String, deserialize: (value) => value ?? "" });
}
