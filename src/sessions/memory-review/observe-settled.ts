import type { AgentSession } from "@earendil-works/pi-coding-agent";
import type { MemoryChange } from "../memory/memory-types.ts";
import { explicitLayerNames } from "../memory/layers/explicit-layer-names.ts";
import { runReviewLoop } from "../background-review/run-review-loop.ts";
import type { MemoryReviewContext } from "./review-types.ts";
import { createMemoryAgentTool } from "./create-agent-tool.ts";
import { reviewPrompt } from "./review-prompt.ts";
import { sendMemoryNotice } from "./send-memory-notice.ts";

/** Counts tool calls and, once a reply settles past either threshold, runs one memory-only review. */
export function observeSettled(ctx: MemoryReviewContext, event: Parameters<Parameters<AgentSession["subscribe"]>[0]>[0]): void {
  if (event.type === "tool_execution_end") {
    if (!ctx.closed && ctx.enabled()) ctx.toolCalls++;
    return;
  }
  const { session, modelRuntime, store, scope, thresholds } = ctx;
  if (event.type !== "agent_settled" || event.aborted || ctx.closed || ctx.running || !ctx.enabled()) return;
  if (ctx.turns < thresholds.userTurns && ctx.toolCalls < thresholds.toolCalls) return;
  ctx.turns = 0;
  ctx.toolCalls = 0;
  let layers;
  try { layers = store.settings().layers; } catch { return; }
  const boundary = ctx.resumeEntry();
  const messages = boundary ? resumedMessages(session, boundary) : undefined;
  if (messages?.length === 0) return;
  const changes: MemoryChange[] = [];
  const explicit = explicitLayerNames(store);
  const tool = createMemoryAgentTool(store, { ...scope, source: "review" }, async (result) => {
    changes.push(...result.changes.filter((change) => !explicit.has(change.target)));
    const control = result.changes.filter((change) => explicit.has(change.target));
    if (control.length && !ctx.closed) await sendMemoryNotice(session, { source: "control", changes: control });
  });
  ctx.running = runReviewLoop({
    session,
    modelRuntime,
    ...(messages ? { messages } : {}),
    label: "Memory review",
    sessionId: scope.sessionId,
    prompt: reviewPrompt(layers, store.render({ instance: scope.instance, ...(scope.project === undefined ? {} : { project: scope.project }) })),
    tools: [tool],
    onComplete: async () => {
      if (changes.length && !ctx.closed) await sendMemoryNotice(session, { source: "review", changes });
    },
    onFinally: () => { ctx.running = undefined; },
  });
}

// Projection order can differ from storage order. Summaries may span the boundary.
function resumedMessages(session: AgentSession, boundary: string): AgentSession["messages"] {
  const manager = session.sessionManager;
  const recent = new Set<string>();
  for (const entry of manager.getEntries().reverse()) {
    if (entry.id === boundary) break;
    if (entry.type === "message") recent.add(entry.id);
  }
  const result: AgentSession["messages"] = [];
  for (const { sourceEntry, messages } of manager.buildSessionProjection().entries) {
    if (!recent.has(sourceEntry.id)) continue;
    for (const message of messages) {
      if (message.role !== "user" && message.role !== "assistant") continue;
      if (typeof message.content === "string") {
        if (message.content) result.push(message);
      } else {
        const content = message.content.flatMap((part) => part.type === "text" ? [part] : []);
        if (!content.length) continue;
        result.push({ ...message, content });
      }
    }
  }
  return result;
}
