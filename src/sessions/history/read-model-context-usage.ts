import type { AgentSession } from "@earendil-works/pi-coding-agent";
import { estimateTokens } from "@earendil-works/pi-coding-agent";
import { getCurrentSystemMessage } from "@earendil-works/pi-ai";
import { SHAKE_MARK } from "../../plugins/shake/plugin-identity.ts";

export function readModelContextUsage(session: AgentSession): ReturnType<AgentSession["getContextUsage"]> {
  const usage = session.getContextUsage();
  if (!usage || usage.tokens !== null) return usage;
  const { sessionManager } = session;
  const latest = sessionManager.getBranch().findLast((entry) => entry.type === "compaction"
    || (entry.type === "custom" && entry.customType === SHAKE_MARK));
  if (latest?.type !== "custom") return usage;
  // Pi leaves usage unknown after compaction until the model answers. A later shake has a fresh local estimate.
  const { messages } = sessionManager.buildSessionProjection();
  const system = getCurrentSystemMessage(messages);
  const tokens = messages.reduce((total, message) => total + (message.role === "system" ? 0 : estimateTokens(message)), system ? estimateTokens(system) : 0);
  return { ...usage, tokens, percent: (tokens / usage.contextWindow) * 100 };
}
