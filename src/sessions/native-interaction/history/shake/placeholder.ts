import { ENTRY_READ_TOOL_NAME } from "../../../../plugins/history/plugin-identity.ts";

export function placeholder(label: string, tokens: number, targetId: string): string {
  return `[${label} omitted (~${tokens.toLocaleString("en-US")} tokens); read with ${ENTRY_READ_TOOL_NAME}(entry_id=${JSON.stringify(targetId)})]`;
}
