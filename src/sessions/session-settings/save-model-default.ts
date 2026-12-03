import type { AgentSession } from "@earendil-works/pi-coding-agent";
import { openModelDefaults } from "./open-model-defaults.ts";

export async function saveModelDefault(agentDir: string, choice: Pick<NonNullable<AgentSession["model"]>, "provider" | "id"> | AgentSession["thinkingLevel"]): Promise<void> {
  const settings = openModelDefaults(agentDir);
  if (typeof choice === "string") settings.setDefaultThinkingLevel(choice);
  else settings.setDefaultModelAndProvider(choice.provider, choice.id);
  await settings.flush();
  const [failure] = settings.drainErrors();
  if (failure) {
    console.error(`[${new Date().toISOString()}] Could not save the PRK model default:`, failure.error);
    throw new Error("Applied to this session, but could not save the default for new sessions.");
  }
}
