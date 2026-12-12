import { contentText } from "../conversation/content-text.ts";
import { safeText } from "../../workbench/payloads/safe-text.js";
import { printable } from "../../workbench/payloads/printable.js";
import type { TranscriptMessage } from "../conversation/conversation-types.ts";
import { isPayload } from "../payload/is-payload.ts";

export function matchTranscriptMessages(messages: readonly TranscriptMessage[], query: string): string[] {
  const needle = query.trim().toLocaleLowerCase();
  if (!needle) return [];
  const includes = (text: unknown) => safeText(text).toLocaleLowerCase().includes(needle);
  return messages.filter(({ content, metadata }) => {
    const custom = metadata?.custom;
    return includes(custom?.copyText)
      || custom?.attachments?.some(({ name }) => includes(name))
      || custom?.references?.some(({ name, path, text }) => includes(name) || includes(path) || includes(text))
      || content.some((part) => {
        if (part.type !== "tool-call") return includes(contentText(part));
        const details = part.result?.details;
        const searchable = (part.toolName === "kernel_code" || part.toolName === "kernel_read") && isPayload(details)
          ? { ...details, kernelResults: undefined } : details;
        return includes(`${part.argsText || ""}\n${printable(part.result)}\n${JSON.stringify(searchable || {})}\n${part.artifact?.output || ""}`);
      });
  }).map(({ id }) => id);
}
