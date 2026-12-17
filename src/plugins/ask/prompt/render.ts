export function renderAsk(callable: readonly string[]): string {
  return callable.includes("ask") ? "Use gateway.ask for approvals and decisions. It shows a pending prompt, waits, and returns the answer text." : "";
}
