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
