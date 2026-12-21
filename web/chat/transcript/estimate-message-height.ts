import type { TranscriptMessage } from "../conversation/conversation-types.ts";
import type { TranscriptDisplay } from "./presentation-types.ts";
import { transcriptVisibility } from "./transcript-visibility.ts";
import { turnGrouping } from "./turns/turn-grouping.ts";
import { isSingleTool } from "./turns/is-single-tool.ts";
import { toolState } from "./tool-calls/tool-state.ts";

const LINE_HEIGHT = 27;

export function estimateMessageHeight(message: TranscriptMessage | undefined, width: number, display: TranscriptDisplay | undefined, imageCounts: Map<string, number>): number {
  if (!message) return 56;
  const { role, content, metadata } = message;
  if (metadata?.isOptimistic) return 24;
  if (role === "system") return 36;
  const user = role === "user";
  const custom = metadata?.custom;
  const bodyWidth = user && !custom?.peerMessage ? width * (width < 700 ? 0.96 : 0.77) - (width < 700 ? 32 : 42) : width;
  const columns = Math.max(16, Math.floor(bodyWidth / 8));
  const visibility = transcriptVisibility(message, display);
  const groups = user ? null : turnGrouping(content, display?.turnFoldMode, visibility);
  const processOpen = display?.expandTools || message.status?.type === "running" || !custom?.finalAnswerParts;
  const visible = groups ? groups.flatMap(({ groupKey, indices }) => !groupKey || (groupKey.startsWith("process:") && processOpen)
    ? indices.flatMap((index) => content[index] ?? []) : []) : content;
  const text = visibility.showText ? visible.filter((part) => part.type === "text").map((part) => part.text).join("\n") : "";
  const lines = (value: string) => value.split("\n").reduce((count, line) => count + Math.max(1, Math.ceil(line.replace(/[^\x00-\x7f]/g, "ww").length / columns)), 0);
  const textHeight = text ? lines(text) * LINE_HEIGHT : 0;
  if (user) {
    const attachments = custom?.attachments?.some(({ image }) => image) ? 160 : custom?.attachments?.length ? 30 : 0;
    return 66 + Math.min(textHeight, custom?.peerMessage ? 76 : 240) + attachments + (custom?.references?.length ? 26 : 0);
  }
  const thinkingHeight = visibility.showThinking ? visible.reduce((height, part) => part.type === "reasoning"
    ? height + 32 + (display?.expandThinking ? lines(part.text) * 21 : 0) : height, 0) : 0;
  const foldHeight = (groups ?? []).reduce((height, { groupKey, indices }) => {
    if (!groupKey) return height;
    if (groupKey.startsWith("interim:")) return height + 38;
    if (isSingleTool(indices, content)) return height + 32;
    const tools = indices.map((index) => content[index]).filter((part) => part?.type === "tool-call");
    const steps = groupKey.startsWith("steps:");
    const open = groupKey.startsWith("process:") ? processOpen : display?.expandTools || (steps && processOpen) || tools.some((part) => toolState(part) !== "done");
    return height + 38 + (open ? (steps ? indices.length : tools.length) * 33 + 8 : 0);
  }, 0);
  // Thumbnail grid: 176px wide, 112px high, 8px row/column gap, 12px bottom margin.
  const perRow = Math.max(1, Math.floor((width + 8) / 184));
  const imageHeight = display?.showImages === false ? 0 : content.reduce((height, part) => {
    const count = part.type === "tool-call" && part.toolName === "kernel_code" && (imageCounts?.get(part.toolCallId) || part.metadata?.outputPreview?.imageCount);
    return count ? height + Math.ceil(count / perRow) * 120 + 4 : height;
  }, 0);
  return Math.max(24, thinkingHeight + foldHeight + imageHeight + textHeight + (text ? 46 : 0) + (visibility.showText ? 0 : 24));
}
