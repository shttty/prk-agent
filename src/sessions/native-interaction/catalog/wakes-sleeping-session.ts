export function wakesSleepingSession(action: string): boolean {
  return ["compact", "shake", "settings", "tree", "tree-label"].includes(action);
}
