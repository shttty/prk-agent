import type { LearningReviewContext } from "./review-types.ts";

/** Marks that a derived child submitted a result so the settling turn runs at most one async review. */
export function triggerOnResult(ctx: LearningReviewContext): void {
  if (ctx.closed || !ctx.scope.derived || !ctx.options.reviewOnResult || ctx.reviewed) return;
  ctx.pendingResultReview = true;
}
