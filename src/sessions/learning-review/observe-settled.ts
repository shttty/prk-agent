import type { AgentSession } from "@earendil-works/pi-coding-agent";
import type { LearningReviewContext } from "./review-types.ts";
import { startLearningReview } from "./start-review.ts";

/** Counts tool calls and triggers skill/tool crystallization on high threshold or child result delivery. */
export function observeSettled(ctx: LearningReviewContext, event: Parameters<Parameters<AgentSession["subscribe"]>[0]>[0]): void {
  if (event.type === "tool_execution_end") {
    if (!ctx.closed && event.toolName !== "session_result" && (ctx.capabilities.skillEnabled() || ctx.capabilities.toolEnabled())) {
      ctx.toolCalls++;
    }
    return;
  }
  if (event.type !== "agent_settled" || event.aborted || ctx.closed || ctx.running) return;
  if (ctx.pendingResultReview) {
    ctx.pendingResultReview = false;
    if (ctx.options.reviewOnResult && !ctx.reviewed && ctx.toolCalls > 0) {
      ctx.toolCalls = 0;
      ctx.reviewed = true;
      startLearningReview(ctx, true);
    }
    return;
  }
  if (ctx.scope.derived && ctx.reviewed) return;
  if (ctx.toolCalls < ctx.options.toolCalls) return;
  if (!ctx.capabilities.skillEnabled() && !ctx.capabilities.toolEnabled()) return;
  ctx.toolCalls = 0;
  ctx.reviewed = true;
  startLearningReview(ctx, false);
}
