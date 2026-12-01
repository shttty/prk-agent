import { ENTRY_READ_TOOL_NAME } from "./plugin-identity.ts";

export function formatEntryReadCall(entryId: string, offset?: number): string {
  return `${ENTRY_READ_TOOL_NAME}(entry_id=${JSON.stringify(entryId)}${offset === undefined ? "" : `, offset=${offset}`})`;
}
