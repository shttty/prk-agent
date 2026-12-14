import type { AgentSession } from "@earendil-works/pi-coding-agent";
import { estimateTokens } from "@earendil-works/pi-coding-agent";
import { getCurrentSystemMessage } from "@earendil-works/pi-ai";
import { reuseProjection } from "./projection-cache/reuse-projection.ts";

export function readModelContextUsage(session: AgentSession): ReturnType<AgentSession["getContextUsage"]> {
  const usage = session.getContextUsage();
  if (!usage || usage.tokens !== null) return usage;
  const { model, sessionManager } = session;
  const tokens = reuseProjection(sessionManager, "context-tokens", model, () => {
    const { messages } = sessionManager.buildSessionProjection();
    // Pi folds the recorded prompt and tool deltas into a single system message.
    const system = getCurrentSystemMessage(messages);
    let total = system ? estimateTokens(system, model) : 0;
    for (const message of messages) {
      if (message.role !== "system") total += estimateTokens(message, model);
    }
    return total;
  });
  return { ...usage, tokens, percent: (tokens / usage.contextWindow) * 100 };
}
