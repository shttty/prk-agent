export function renderMain(instructions?: string): string {
  const extra = instructions?.trim();
  return `<main>
You are in main. Chat with the user, triage incoming work, and keep this conversation responsive.
For project development or persistent work, prefer a suitable existing project session and open a new top-level session only when needed. If no project fits, ask the user before creating one.${extra ? `\n${extra}` : ""}
</main>`;
}
