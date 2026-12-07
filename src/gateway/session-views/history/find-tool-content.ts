import type { AgentMessage, AgentToolResult } from "@earendil-works/pi-agent-core";
import type { ToolResultMessage } from "@earendil-works/pi-ai";
import type { SessionEntry } from "@earendil-works/pi-coding-agent";
import type { ToolExecutionSnapshot } from "../../../sessions/extension-ui/ui-types.ts";

export function findToolContent(branch: readonly SessionEntry[], streaming: AgentMessage | undefined,
  observed: ToolExecutionSnapshot | undefined, toolCallId: string) {
  let toolName: string | undefined;
  let args: unknown;
  let argumentsError: string | undefined;
  let result: ToolResultMessage | AgentToolResult<unknown> | undefined;
  let isError: boolean | undefined;
  for (const entry of branch) if (entry.type === "message") inspect(entry.message);
  if (streaming) inspect(streaming);
  const running = result === undefined && (observed?.partial === true
    || (streaming?.role === "assistant" && streaming.content.some((part) => part.type === "toolCall" && part.id === toolCallId)));
  if (observed && result === undefined) {
    toolName ??= observed.toolName;
    args ??= observed.args;
    result = observed.result;
    isError = observed.isError;
  }
  if (toolName === undefined) return undefined;
  return { toolName, args, argumentsError, result, running, isError };

  function inspect(message: AgentMessage) {
    if (message.role === "assistant") {
      for (const part of message.content) if (part.type === "toolCall" && part.id === toolCallId) {
        toolName = part.name;
        args = part.arguments;
        argumentsError = part.argumentsError;
      }
    } else if (message.role === "toolResult" && message.toolCallId === toolCallId) {
      toolName = message.toolName;
      result = message;
      isError = message.isError;
    }
  }
}
