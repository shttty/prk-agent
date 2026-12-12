import { createHash } from "node:crypto";
import type { Options, ToolContentPreview } from "../content-types.ts";
import { limitPreview } from "./limit-preview.ts";

export function preview(value: unknown, text: string, options: Options, always = false): ToolContentPreview | undefined {
  const bytes = Buffer.byteLength(text, "utf8");
  const rows = text.split("\n");
  const lines = rows.length;
  // Compact JSON also accounts for non-display details, structured content and images.
  const serialized = JSON.stringify(value) ?? "null";
  if (!always && bytes <= options.maxBytes && lines <= options.maxLines
    && Buffer.byteLength(serialized, "utf8") <= options.maxBytes) return undefined;
  return { preview: limitPreview(rows, options), bytes, lines, version: createHash("sha256").update(serialized).digest("hex") };
}
