import { formatEntryReadCall } from "../format-entry-read-call.ts";

export function placeholder(label: string, tokens: number, targetId: string): string {
  return `[${label} omitted (~${tokens.toLocaleString("en-US")} tokens); read with ${formatEntryReadCall(targetId)}]`;
}
