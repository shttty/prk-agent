import type { LearningReviewContext } from "./review-types.ts";
import { startLearningReview } from "./start-review.ts";

/** Closes the session observer; detached child-result reviews continue asynchronously under Gateway shutdown signal. */
export async function closeReview(ctx: LearningReviewContext, unsubscribe: () => void): Promise<void> {
  if (ctx.pendingResultReview && !ctx.reviewed && !ctx.running && ctx.toolCalls > 0 && ctx.options.reviewOnResult) {
    ctx.pendingResultReview = false;
    ctx.toolCalls = 0;
    ctx.reviewed = true;
    startLearningReview(ctx, true);
  }
  ctx.closed = true;
  unsubscribe();
  if (ctx.running && !ctx.running.detached) {
    ctx.running.controller.abort();
    await ctx.running.completion;
  }
}
