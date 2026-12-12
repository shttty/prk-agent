import type { AgentSession } from "@earendil-works/pi-coding-agent";

export function supportsSpeed(model: AgentSession["model"]): boolean {
  return !!model && model.id.startsWith("gpt-") && (model.api === "openai-responses" || model.api === "openai-codex-responses");
}
