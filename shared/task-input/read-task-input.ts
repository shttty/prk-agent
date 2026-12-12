import { splitAttachmentReferences } from "../attachment-references/split-attachment-references.ts";
import { DIRECTORY } from "./task-input-constants.ts";
import type { TaskPart } from "./task-input-types.ts";

type TaskInput = { text: string; parts: TaskPart[] };

/** A plugin may transform user input. Any broken boundary leaves the entire SDK text visible. */
export function readTaskInput(text: string): TaskInput {
  const raw = { text, parts: [] };
  const end = text.lastIndexOf(DIRECTORY);
  if (end < 0 || !text.endsWith("]]")) return raw;
  let directory: unknown;
  try { directory = JSON.parse(text.slice(end + DIRECTORY.length, -1)); }
  catch { return raw; }
  if (!Array.isArray(directory)) return raw;
  const [size, ...entries]: unknown[] = directory;
  if (!natural(size) || size > end) return raw;
  let cursor = size;
  let previous = 0;
  const parts: TaskPart[] = [];
  for (const entry of entries) {
    if (!entry || typeof entry !== "object" || !("length" in entry) || !natural(entry.length)
      || !("offset" in entry) || !natural(entry.offset)) return raw;
    const at = entry.offset - parts.length;
    if (at < previous || at > size || /[\uDC00-\uDFFF]/u.test(text.charAt(at))) return raw;
    if (cursor) {
      if (!text.startsWith("\n\n", cursor)) return raw;
      cursor += 2;
    }
    const block = text.slice(cursor, cursor + entry.length);
    const part = readPart(entry, block);
    if (!part) return raw;
    parts.push({ ...part, offset: entry.offset });
    cursor += entry.length;
    previous = at;
  }
  return cursor === end ? { text: text.slice(0, size), parts } : raw;
}

function natural(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

function readPart(entry: object, block: string): TaskPart | null {
  const { type, sessionId, entryId, name, path, target } = entry as Record<string, unknown>;
  if (name !== undefined && typeof name !== "string") return null;
  if (type === "browser-upload") {
    const upload = splitAttachmentReferences(block);
    return upload.paths.length === 1 && !block.includes("\n") ? { type, source: "browser", path: upload.paths[0]! } : null;
  }
  if (type === "session" && typeof sessionId === "string" && block.startsWith("[session-reference ") && block.endsWith("\n[/session-reference]")) {
    return { type, source: "user", sessionId, name: name || sessionId };
  }
  if (type === "target-file" && typeof sessionId === "string" && typeof path === "string" && typeof target === "string"
    && block.startsWith("[target-file ") && block.endsWith("\n[/target-file]")) {
    return { type, source: "session-target", sessionId, path, target, name: name || path };
  }
  const close = "\n[/reference-text]";
  if ((type !== "message" && type !== "text") || !block.startsWith("[reference-text ") || !block.endsWith(close)) return null;
  const text = block.slice(block.indexOf("\n") + 1, -close.length);
  const quote = { type, source: "user", text, ...(name ? { name } : {}) };
  if (sessionId === undefined && entryId === undefined) return quote;
  return typeof sessionId === "string" && typeof entryId === "string" ? { ...quote, sessionId, entryId } : null;
}
