import { t } from "../../../i18n/assemble-i18n.ts";
import type { ToolRun } from "./tool-run-types.ts";
import { isRecord } from "../is-record.ts";
import { safeText } from "../safe-text.ts";
import { emptyToolRun } from "./empty-tool-run.ts";
import { toolCode } from "./tool-code.ts";
import { exactPrintable } from "./exact-printable.ts";
import { unknownToolResult } from "./unknown-tool-result.ts";
import { toolKey } from "./tool-key.ts";

export function historicalToolRuns(messages: unknown, sessionId: string | null): Map<string, ToolRun> {
  const runs = new Map<string, ToolRun>();
  if (!Array.isArray(messages)) return runs;
  const displaySessionId = sessionId || "session";
  for (const [messageIndex, message] of messages.entries()) {
    if (!isRecord(message)) continue;
    if (message.role === "assistant" && Array.isArray(message.content)) {
      for (const [partIndex, part] of message.content.entries()) {
        if (!isRecord(part) || part.type !== "toolCall") continue;
        const id = safeText(part.id) || `historical-call-${messageIndex}-${partIndex}`;
        const key = toolKey(id, displaySessionId);
        runs.set(key, emptyToolRun(key, displaySessionId, safeText(part.name) || "tool", t("payloads.display.historyCall"), toolCode(part.arguments)));
      }
    }
    if (message.role === "toolResult") {
      const id = safeText(message.toolCallId) || `historical-result-${messageIndex}`;
      const key = toolKey(id, displaySessionId);
      const old = runs.get(key) || emptyToolRun(key, displaySessionId, safeText(message.toolName) || "tool", t("payloads.display.historyResult"));
      runs.set(key, {
        ...old,
        toolName: safeText(message.toolName) || old.toolName,
        result: exactPrintable(message),
        isError: message.isError === true,
        unknown: unknownToolResult(message),
        ended: true,
      });
    }
  }
  return runs;
}
