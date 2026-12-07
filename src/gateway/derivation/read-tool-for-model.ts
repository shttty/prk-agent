import type { ReadToolRequest, ToolObservation } from "../../plugins/sessions/tool-observation-types.ts";
import type { HostContext } from "../host/host-state.ts";
import { findToolContent } from "../session-views/history/find-tool-content.ts";
import { pageModelContent } from "../tool-content/page-model-content.ts";
import { WireError } from "../wire/create-error.ts";
import { object } from "../wire/is-record.ts";
import { requireInspectableSession } from "./require-inspectable-session.ts";

export function readToolForModel(ctx: HostContext, actor: string, { sessionId, toolCallId, part = "both", offset = 0 }: ReadToolRequest): ToolObservation {
  const { selected, runtime, manager } = requireInspectableSession(ctx, ctx.methods.storedSession(actor).sessionId, sessionId);
  const found = findToolContent(manager.getBranch(), runtime?.session.state.streamingMessage, runtime?.extensionUi.toolExecution(toolCallId), toolCallId);
  if (!found) throw new WireError("NOT_FOUND", "Tool call content is not present in this SDK session.");
  const { args, argumentsError, result, toolName, isError } = found;
  const running = found.running || (result === undefined && runtime?.session.state.pendingToolCalls.has(toolCallId));
  const status = running ? "running" : isError || argumentsError !== undefined || !result ? "error" : "completed";
  const hasArgs = part !== "result";
  const hasResult = part !== "args";
  const argumentsText = hasArgs ? [argumentsError === undefined ? "" : `[argumentsError] ${argumentsError}`,
    JSON.stringify(args, null, 2)].filter(Boolean).join("\n") : "";
  const parts = hasResult ? result?.content ?? [] : [];
  const images = parts.filter((item) => item.type === "image");
  const resultText = hasResult ? formatResult(parts.filter((item) => item.type === "text").map(({ text }) => text).join("\n"), result?.details, isError) : "";
  const text = part === "both" ? `=== arguments ===\n${argumentsText}\n\n=== result ===\n${resultText}`
    : hasArgs ? argumentsText : resultText;
  return {
    sessionId: selected.sessionId, toolCallId, toolName, status, part,
    ...(isError === undefined ? {} : { isError }),
    ...(argumentsError === undefined ? {} : { hasArgumentsError: true }),
    ...(hasArgs && (args !== undefined || argumentsError !== undefined) ? { argsBytes: Buffer.byteLength(argumentsText) } : {}),
    ...(hasResult && result !== undefined ? { resultBytes: Buffer.byteLength(resultText) } : {}),
    ...pageModelContent(text, offset, images),
  };
}

function formatResult(text: string, details: unknown, isError?: boolean): string {
  if ((!text.trim() || isError) && details != null && typeof details === "object") {
    const pretty = JSON.stringify(details, (_key, value: unknown) =>
      object(value) && value.type === "image" && typeof value.data === "string" ? { type: "image", mimeType: value.mimeType } : value);
    if (pretty) return text ? `${text}\n\n[details] ${pretty}` : `[details] ${pretty}`;
  }
  return text;
}
