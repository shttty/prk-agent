import type { AgentSession } from "@earendil-works/pi-coding-agent";
import type { LearningChange } from "./review-types.ts";

export async function sendLearningNotice(session: AgentSession, changes: readonly LearningChange[]): Promise<void> {
  const parts = changes.map((change) =>
    change.kind === "skill"
      ? `skill ${change.name} (${change.action}, ${change.status})`
      : `tool ${change.name} v${change.version} (${change.status})`);
  await session.sendCustomMessage({
    customType: "learning-notice",
    display: true,
    content: `Learning review saved: ${parts.join("; ")}.`,
    details: { source: "review", changes },
  }, { triggerTurn: false });
}
