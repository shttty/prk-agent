import type { AgentMessage } from "@earendil-works/pi-agent-core";
import type { ProjectedSessionEntry, SessionEntry, SessionManager } from "@earendil-works/pi-coding-agent";

import { readTaskInput } from "../../../../shared/task-input/read-task-input.ts";

const CLOSE = "[/session-reference]";
const FOOTER = `\n${CLOSE}`;
const REFERENCE_MARKER = /\[(\/?)(session-reference|target-file|reference-text)(?:[ \t](?:"(?:\\[^\r\n]|[^"\\\r\n])*"|[^\]"\r\n])*)?\]/gu;

type SnapshotPart = { entryId: string; label: "Summary" | "User" | "Assistant"; block: string };
type SnapshotManager = Pick<SessionManager, "buildSessionProjection" | "getBranch">;

export function sessionSnapshot(sessionId: string, title: string, manager: SnapshotManager, limit: number): string {
  const head = `[session-reference sessionId=${JSON.stringify(sessionId)} title=${boundedTitle(title, Math.floor(limit / 3))}`;
  const header = `${head}]\n`;
  const { entries } = manager.buildSessionProjection();
  const parts: SnapshotPart[] = [];
  let room = limit - header.length - FOOTER.length;
  if (room < 0) throw new RangeError("Session reference header exceeds its snapshot budget.");

  for (let i = entries.length - 1; i >= 0; i--) {
    const { sourceEntry, messages } = entries[i]!;
    const message = messages.find(({ role }) => role === "user" || role === "assistant" || role === "compactionSummary");
    if (!message) continue;
    const text = message.role === "user" ? readTaskInput(messageText(message)).text : stripReferenceBlocks(message.role === "compactionSummary" ? message.summary : messageText(message));
    if (!text.trim()) continue;
    const label = message.role === "compactionSummary" ? "Summary" : message.role === "user" ? "User" : "Assistant";
    let part: SnapshotPart = { entryId: sourceEntry.id, label, block: `${label}:\n${text}` };
    const cost = part.block.length + (parts.length ? 2 : 0);
    if (cost <= room) {
      parts.push(part);
      room -= cost;
      continue;
    }

    const truncatedHeader = `${head} truncated=true]\n`;
    room -= truncatedHeader.length - header.length;
    let note = truncationNote(sessionId, part, entries, manager);
    while (note.length > room && parts.length) {
      part = parts.pop()!;
      room += part.block.length + (parts.length ? 2 : 0);
      note = truncationNote(sessionId, part, entries, manager);
    }
    if (note.length > room) throw new RangeError("Session reference truncation notice exceeds its snapshot budget.");
    const previewRoom = room - note.length - (parts.length ? 2 : 0);
    if (previewRoom > part.label.length + 3) {
      const block = part.block.length <= previewRoom ? part.block
        : `${part.block.slice(0, previewRoom - 1).replace(/[\uD800-\uDBFF]$/u, "")}…`;
      parts.push({ ...part, block });
    }
    return `${truncatedHeader}${note}${parts.reverse().map(({ block }) => block).join("\n\n")}${FOOTER}`;
  }
  return `${header}${parts.reverse().map(({ block }) => block).join("\n\n")}${FOOTER}`;
}

function messageText(message: AgentMessage): string {
  if (message.role !== "user" && message.role !== "assistant") return "";
  const { content } = message;
  return typeof content === "string" ? content : content.filter((part) => part.type === "text").map((part) => part.text).join("\n");
}

function stripReferenceBlocks(text: string): string {
  const visible: string[] = [];
  const stack: string[] = [];
  let start = 0;
  for (const match of text.matchAll(REFERENCE_MARKER)) {
    const [token, closing, tag] = match;
    if (!tag) continue;
    if (closing) {
      if (stack.at(-1) !== tag) continue;
      stack.pop();
      if (!stack.length) start = match.index + token.length;
    } else {
      if (!stack.length) visible.push(text.slice(start, match.index));
      stack.push(tag);
    }
  }
  if (!stack.length) visible.push(text.slice(start));
  return visible.join("").replaceAll(CLOSE, "[\\/session-reference]").trimEnd();
}

function truncationNote(sessionId: string, part: SnapshotPart, entries: readonly ProjectedSessionEntry[], manager: SnapshotManager): string {
  let anchor: string | undefined = part.entryId;
  let detail = "Expand source text";
  if (part.label === "Summary") {
    // session_expand indexes original user and assistant messages, not compactions or edits.
    const branch = manager.getBranch();
    const edited = new Set(branch.flatMap((entry) => entry.type === "context_edit" ? [entry.targetId] : []));
    const pivot = branch.findIndex((entry) => entry.id === part.entryId);
    const expandable = (entry: SessionEntry) => entry.type === "message" && !edited.has(entry.id) && messageText(entry.message).trim();
    anchor = branch.findLast((entry, i) => i < pivot && expandable(entry))?.id
      ?? branch.find((entry, i) => i > pivot && expandable(entry))?.id;
    detail = "The summary cannot be expanded; see nearby original messages";
  } else if (entries.some(({ sourceEntry }) => sourceEntry.type === "context_edit" && sourceEntry.targetId === anchor)) {
    return "Snapshot truncated. Edited text has no expandable entry.\n";
  }
  if (!anchor) return "Snapshot truncated. The summary has no expandable message anchor.\n";
  const ref = `session:${encodeURIComponent(sessionId)}:${encodeURIComponent(anchor)}`;
  return `Snapshot truncated. ${detail}: session_expand(ref=${JSON.stringify(ref)}).\n`;
}

function boundedTitle(title: string, max: number): string {
  const encoded = JSON.stringify(title);
  if (encoded.length <= max) return encoded;
  let short = '"';
  for (const character of title) {
    const fragment = JSON.stringify(character).slice(1, -1);
    if (short.length + fragment.length + 2 > max) break;
    short += fragment;
  }
  return `${short}…"`;
}
