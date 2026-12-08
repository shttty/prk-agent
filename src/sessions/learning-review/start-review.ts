import type { AgentTool } from "@earendil-works/pi-agent-core";
import { runReviewLoop } from "../background-review/run-review-loop.ts";
import type { LearningChange, LearningReviewContext } from "./review-types.ts";
import { createSkillReviewTools } from "./create-skill-review-tools.ts";
import { createToolReviewTool } from "./create-tool-review-tool.ts";
import { learningReviewPrompt } from "./review-prompt.ts";
import { sendLearningNotice } from "./send-learning-notice.ts";

/** Starts one background skill/tool review using only currently enabled capabilities. */
export function startLearningReview(ctx: LearningReviewContext, detached: boolean): void {
  const skillEnabled = Boolean(ctx.skillLibrary) && ctx.capabilities.skillEnabled();
  const toolEnabled = Boolean(ctx.toolLibrary) && ctx.capabilities.toolEnabled();
  if (!skillEnabled && !toolEnabled) return;
  const changes: LearningChange[] = [];
  const tools: AgentTool<any>[] = [];
  if (skillEnabled && ctx.skillLibrary) {
    tools.push(...createSkillReviewTools(ctx.skillLibrary, ctx.capabilities.skillReadEnabled(), (change) => { changes.push(change); }));
  }
  if (toolEnabled && ctx.toolLibrary) {
    tools.push(createToolReviewTool(ctx.toolLibrary, ctx.capabilities.reservedToolNames, (change) => { changes.push(change); }));
  }
  const prompt = learningReviewPrompt({
    scope: ctx.scope,
    skillEnabled,
    toolEnabled,
    existingSkills: skillEnabled ? ctx.skillLibrary?.list() : undefined,
    existingTools: toolEnabled ? ctx.toolLibrary?.list() : undefined,
  });
  const run = runReviewLoop({
    session: ctx.session,
    modelRuntime: ctx.modelRuntime,
    label: "Learning review",
    sessionId: ctx.scope.sessionId,
    prompt,
    tools,
    parentSignal: detached ? ctx.options.detachedSignal : undefined,
    onComplete: async () => {
      if (!changes.length) return;
      if (!ctx.closed) {
        await sendLearningNotice(ctx.session, changes).catch(() => logSaved(ctx.scope.sessionId, changes));
      } else {
        logSaved(ctx.scope.sessionId, changes);
      }
    },
    onFinally: () => {
      if (ctx.running?.controller === run?.controller) ctx.running = undefined;
    },
  });
  if (run) ctx.running = { ...run, detached };
}

function logSaved(sessionId: string, changes: readonly LearningChange[]): void {
  const summary = changes.map((change) =>
    change.kind === "skill"
      ? `skill ${change.name} (${change.action}, ${change.status})`
      : `tool ${change.name} v${change.version} (${change.status})`).join("; ");
  console.error(`[${new Date().toISOString()}] Learning review for ${sessionId} saved: ${summary}.`);
}
