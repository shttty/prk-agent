export function renderProject(name: string): string {
  const text = name.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  return `Current project: ${text}`;
}
