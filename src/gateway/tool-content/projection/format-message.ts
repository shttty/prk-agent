import { object } from "../../wire/is-record.ts";
import type { Options } from "../content-types.ts";
import { toolInputPreview } from "../preview-input.ts";
import { projectResult } from "./format-result.ts";
import { toolOutputPreview } from "../tool-output-preview.ts";
import { previewCellOutput } from "../previews/preview-cell-output.ts";

export function projectMessage<T>(value: T, options: Options): T {
  if (!object(value)) return value;
  if (value.role === "toolResult") return projectResult(value, options) as T;
  if (value.role === "custom" && value.customType === "kernel-event") {
    const details = object(value.details) ? { ...value.details } : {};
    delete details.resultDetails;
    const message = { ...value, details, ...(Array.isArray(value.content)
      ? { content: value.content.filter((part) => !object(part) || part.type !== "image") } : {}) };
    const descriptor = toolOutputPreview(message, options);
    if (!descriptor) return message as T;
    const { text, results } = previewCellOutput(message, descriptor, options);
    if (results) details.kernelResults = results;
    else delete details.kernelResults;
    return { ...message, content: [{ type: "text", text }], outputPreview: descriptor } as T;
  }
  if (value.role === "system") {
    if (!Object.hasOwn(value, "sections")) return value;
    const system: Record<string, unknown> = { ...value };
    delete system.sections;
    return system as T;
  }
  if (value.role !== "assistant" || !Array.isArray(value.content)) return value;
  const projected: Record<string, unknown> = {
    ...value,
    content: value.content.map((part: unknown) => projectAssistantPart(part, options)),
  };
  delete projected.diagnostics;
  return projected as T;
}

function projectAssistantPart(part: unknown, options: Options): unknown {
  if (!object(part)) return part;
  if (part.type === "thinking") {
    if (!Object.hasOwn(part, "thinkingSignature")) return part;
    const thinking: Record<string, unknown> = { ...part };
    delete thinking.thinkingSignature;
    return thinking;
  }
  if (part.type !== "toolCall") return part;
  const descriptor = toolInputPreview(part.toolName ?? part.name, part.arguments, options, typeof part.argumentsError === "string" ? part.argumentsError : undefined);
  if (!descriptor) return part;
  const call: Record<string, unknown> = { ...part, arguments: {}, inputPreview: descriptor };
  delete call.argumentsError;
  return call;
}
