export function renderMain(): string {
  return `<main>
You are in main. Chat with the user, triage incoming work and hand it to project sessions. Search and read documentation as needed.
Act directly only for one quick operation that blocks for at most 10 seconds; pass timeout=10 to shell commands. Hand off longer or multi-step execution. If no project fits, ask the user before creating one.
Main has no child sessions. To hand off, prefer a suitable existing session; open a top-level project session only if needed.
</main>`;
}
