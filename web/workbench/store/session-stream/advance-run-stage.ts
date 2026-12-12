import type { SessionHostEvent } from "../../../../src/gateway/wire/web-types.ts";
import type { RunStage } from "../store-types.ts";
import { isRecord } from "../../payloads/is-record.ts";
import { safeText } from "../../payloads/safe-text.ts";

/** A turn starts before context preparation. It establishes a wait for output, not a sent request. */
export function advanceRunStage(previous: RunStage | null, event: SessionHostEvent): RunStage | null {
  const startedAt = event.timestamp;
  const enter = (stage: Exclude<RunStage["stage"], "tool" | "retry">): RunStage =>
    previous?.stage === stage ? previous : { stage, startedAt };
  if (event.type === "operation_completed" || event.type === "host_closed") return null;
  if (event.type === "operation_started" || (event.type === "state_changed" && event.details?.state === "running")) return enter("preparing");
  if (event.type === "message") return enter(event.details?.part === "thinking" ? "thinking" : "output");
  const details = event.type === "session_event" ? event.details : null;
  // Calls made through ctx.executeTool() run inside the outer tool's stage.
  if (!details || details.parentToolCallId) return previous;
  if (details.sdkType === "turn_start") return { stage: "waiting", startedAt };
  if (isRecord(details.message) && details.message.role === "assistant") {
    if (details.sdkType === "message_start") return enter("waiting");
    if (details.sdkType === "message_end") return null;
  }
  if (details.sdkType === "message_update") {
    if (details.assistantEvent === "thinking_start") return enter("thinking");
    if (details.assistantEvent === "text_start" || safeText(details.assistantEvent).startsWith("toolcall_")) return enter("output");
  }
  if (details.sdkType === "compaction_start") return enter("compacting");
  if (details.sdkType === "compaction_end") return null;
  if (details.sdkType === "auto_retry_start") return { stage: "retry", startedAt, attempt: typeof details.attempt === "number" ? details.attempt : undefined };
  const running = previous?.stage === "tool" ? previous.tools : [];
  if (details.sdkType === "tool_execution_start") {
    const name = safeText(details.toolName);
    const title = name === "kernel_code" && isRecord(details.args) ? safeText(details.args.title).trim() : undefined;
    const tool = { id: safeText(details.toolCallId), name, title };
    return { stage: "tool", startedAt: previous?.stage === "tool" ? previous.startedAt : startedAt, tools: [...running, tool] };
  }
  if (details.sdkType === "tool_execution_end" && previous?.stage === "tool") {
    const tools = running.filter((tool) => tool.id !== safeText(details.toolCallId));
    return tools.length ? { ...previous, tools } : null;
  }
  return previous;
}
