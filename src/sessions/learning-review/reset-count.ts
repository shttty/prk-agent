import type { LearningReviewContext } from "./review-types.ts";

export function resetCount(ctx: LearningReviewContext): void {
  ctx.toolCalls = 0;
}
