export function renderAsk(callable: readonly string[]): string {
  return callable.includes("ask") ? "In a cell, gateway.ask waits for the user and returns answer text." : "";
}
