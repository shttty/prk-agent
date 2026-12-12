import type { TranscriptMessage } from "../conversation/conversation-types.ts";
import type { TranscriptDisplay } from "./presentation-types.ts";
export function transcriptVisibility(message: TranscriptMessage, { showThinking = true, streamOutput = true, foldInterimText = false }: Partial<TranscriptDisplay> = {}) {
  const finalParts = message.metadata?.custom.finalAnswerParts;
  return {
    showThinking,
    foldBefore: foldInterimText && finalParts && message.status?.type === "complete" ? message.content.length - finalParts : 0,
    showText: message.role !== "assistant" || message.status?.type !== "running" || streamOutput,
  };
}
