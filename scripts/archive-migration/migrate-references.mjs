import { readTaskInput } from "../../shared/task-input/read-task-input.ts";
import { DIRECTORY } from "../../shared/task-input/task-input-constants.ts";

export function migrateReferences(entry) {
  if (entry.type !== "message" || entry.message?.role !== "user") return entry;
  const { content } = entry.message;
  if (typeof content === "string") {
    const text = migrateDirectory(content, entry.id);
    return text === content ? entry : { ...entry, message: { ...entry.message, content: text } };
  }
  if (!Array.isArray(content)) return entry;
  let updated;
  for (const [index, block] of content.entries()) {
    if (block?.type !== "text" || typeof block.text !== "string") continue;
    const text = migrateDirectory(block.text, entry.id);
    if (text === block.text) continue;
    updated ??= content.slice();
    updated[index] = { ...block, text };
  }
  return updated ? { ...entry, message: { ...entry.message, content: updated } } : entry;
}

function migrateDirectory(text, id) {
  const start = text.lastIndexOf(DIRECTORY);
  if (start < 0 || !text.endsWith("]]")) return text;
  const prefix = text.slice(0, start + DIRECTORY.length);
  let directory;
  try { directory = JSON.parse(text.slice(prefix.length, -1)); }
  catch { return text; }
  if (!Array.isArray(directory)) return text;
  const references = directory.slice(1).filter(part => part?.type === "text");
  if (!references.length) return text;
  for (const reference of references) reference.type = "message";
  const migrated = prefix + JSON.stringify(directory) + "]";
  if (readTaskInput(migrated).parts.length !== directory.length - 1) {
    throw new Error(`Cannot migrate legacy reference directory in user entry ${id}: invalid boundaries or source metadata`);
  }
  return migrated;
}
