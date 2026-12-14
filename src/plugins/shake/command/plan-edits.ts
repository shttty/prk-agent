import { estimateTokens, type ExtensionContext, type SessionManager } from "@earendil-works/pi-coding-agent";
import type { ImageContent, TextContent, ThinkingContent, ToolCall } from "@earendil-works/pi-ai";
import { omitTextBlocks } from "./omit-text-blocks.ts";
import { placeholder } from "./placeholder.ts";
import type { ShakeEdit, ShakeOptions } from "./shake-types.ts";

export function planShakeEdits(manager: SessionManager, options: ShakeOptions, model: ExtensionContext["model"]): ShakeEdit[] {
  const textTokens = (content: string) => estimateTokens({ role: "user", content, timestamp: 0 }, model);
  const edited = new Set(manager.getBranch().flatMap((entry) => entry.type === "context_edit" ? [entry.targetId] : []));
  const edits: ShakeEdit[] = [];
  let recent = 0;
  for (const { sourceEntry, messages } of manager.buildSessionProjection().entries.reverse()) {
    if (recent < options.keep) {
      for (const message of messages) recent += estimateTokens(message, model);
      continue;
    }
    if (edited.has(sourceEntry.id)) continue;
    const message = messages[0];
    if (!message || (message.role !== "user" && message.role !== "assistant" && message.role !== "toolResult" && message.role !== "custom")) continue;
    if (message.role === "toolResult" && message.toolName.toLowerCase().startsWith("skill")) continue;
    const { id } = sourceEntry;
    if (typeof message.content === "string") {
      const { content } = message;
      if (options.mode !== "text") continue;
      const shortened = omitTextBlocks(content, id, options.block, textTokens);
      const tokensSaved = textTokens(content) - textTokens(shortened);
      if (tokensSaved > 0) edits.push({ targetId: id, replacement: { content: shortened }, tokensSaved });
    } else if (options.mode === "text" && message.role === "toolResult") {
      const text = message.content.filter((block) => block.type === "text");
      const amount = estimateTokens({ ...message, content: text }, model);
      const marker = placeholder(`${message.toolName} output`, amount, id);
      const newContent = [{ type: "text" as const, text: marker }, ...message.content.filter((block) => block.type !== "text")];
      const tokensSaved = amount - textTokens(marker);
      if (tokensSaved > 0) edits.push({ targetId: id, replacement: { content: newContent }, tokensSaved });
    } else {
      let tokensSaved = 0;
      const shorten = <Block extends TextContent | ImageContent | ThinkingContent | ToolCall>(blocks: Block[]): (Block | TextContent)[] => blocks.map((block) => {
        if (options.mode === "text" && block.type === "text") {
          const text = omitTextBlocks(block.text, id, options.block, textTokens);
          if (text === block.text) return block;
          tokensSaved += textTokens(block.text) - textTokens(text);
          return { ...block, text };
        }
        if (options.mode === "images" && block.type === "image") {
          const amount = estimateTokens({ role: "user", content: [block], timestamp: 0 }, model);
          const text = placeholder("image", amount, id);
          tokensSaved += amount - textTokens(text);
          return { type: "text" as const, text };
        }
        if (options.mode === "thinking" && block.type === "thinking") {
          const amount = textTokens(block.thinking);
          const text = placeholder("reasoning", amount, id);
          tokensSaved += amount - textTokens(text);
          return { type: "text" as const, text };
        }
        return block;
      });
      const newContent = message.role === "assistant" ? shorten(message.content) : shorten(message.content);
      if (newContent.every((block, index) => block === message.content[index])) continue;
      edits.push({ targetId: id, replacement: { content: newContent }, tokensSaved: Math.max(0, tokensSaved) });
    }
  }
  return edits.reverse();
}
