export function placeholder(label: string, tokens: number, targetId: string): string {
  return `[${label} omitted (~${tokens.toLocaleString("en-US")} tokens) · entry ${targetId}]`;
}
