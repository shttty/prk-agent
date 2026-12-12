import { useLocalStorage } from "@mantine/hooks";
import { useTurnFoldMode } from "./turns/use-turn-fold-mode.ts";

const immediate = { getInitialValueInEffect: false };

export function useTranscriptEffects() {
  const turnFoldMode = useTurnFoldMode();
  return {
    turnFoldMode,
    // Seed once from the previous display; choosing a preset does not change this switch.
    foldInterimText: useLocalStorage({ ...immediate, key: "pi-fold-interim-text", defaultValue: turnFoldMode[0] === "whole" }),
    showThinking: useLocalStorage({ ...immediate, key: "pi-show-thinking", defaultValue: true }),
    expandTools: useLocalStorage({ ...immediate, key: "pi-expand-tools", defaultValue: false }),
    expandThinking: useLocalStorage({ ...immediate, key: "pi-expand-thinking", defaultValue: false }),
    streamOutput: useLocalStorage({ ...immediate, key: "pi-stream-output", defaultValue: true }),
  };
}
