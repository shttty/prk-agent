import type { AgentSession, ModelRuntime } from "@earendil-works/pi-coding-agent";
import type { SkillLibrary } from "../skill-library/skill-types.ts";
import type { ToolLibrary } from "../../codemode/tool-library/assemble-tool-library.ts";
import type { LearningReview, LearningReviewCapabilities, LearningReviewContext, LearningReviewOptions } from "./review-types.ts";
import { observeSettled } from "./observe-settled.ts";
import { triggerOnResult } from "./trigger-on-result.ts";
import { resetCount } from "./reset-count.ts";
import { closeReview } from "./close-review.ts";

/** Coordinates background skill/tool crystallization independently from memory review. */
export function createLearningReview(
  session: AgentSession,
  modelRuntime: ModelRuntime,
  libraries: { readonly skillLibrary?: SkillLibrary; readonly toolLibrary?: ToolLibrary },
  { sessionId, derived }: { sessionId: string; derived: boolean },
  capabilities: LearningReviewCapabilities,
  options: LearningReviewOptions,
): LearningReview {
  const ctx: LearningReviewContext = {
    session,
    modelRuntime,
    skillLibrary: libraries.skillLibrary,
    toolLibrary: libraries.toolLibrary,
    sessionId,
    derived,
    capabilities,
    options,
    toolCalls: 0,
    reviewed: false,
    pendingResultReview: false,
    closed: false,
  };
  const unsubscribe = session.subscribe((event) => observeSettled(ctx, event));
  return {
    saved(): void { resetCount(ctx); },
    resultSubmitted(): void { triggerOnResult(ctx); },
    async close(): Promise<void> { await closeReview(ctx, unsubscribe); },
  };
}
