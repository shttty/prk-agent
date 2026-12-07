import type { AgentMessage } from "@earendil-works/pi-agent-core";
import type { SessionEntry } from "@earendil-works/pi-coding-agent";
import { MAX_RECENT_CHARS, MAX_RECENT_ROWS } from "../../plugins/sessions/session-list-constants.ts";
import type { SessionObservation } from "../../plugins/sessions/session-types.ts";
import { WireError } from "../wire/create-error.ts";

type Recent = SessionObservation["recent"];

export function readSessionRecent(branch: readonly SessionEntry[], limit: number, beforeEntryId?: string,
  streaming?: AgentMessage, pendingToolCalls?: ReadonlySet<string>): Pick<SessionObservation, "recent" | "nextBeforeEntryId"> {
  const before = beforeEntryId === undefined ? branch.length : branch.findIndex(({ id }) => id === beforeEntryId);
  if (before < 0) throw new WireError("NOT_FOUND", "The beforeEntryId is not on the current session branch.");
  const running = new Set(pendingToolCalls);
  if (running.size) for (const entry of branch) {
    if (entry.type === "message" && entry.message.role === "toolResult") running.delete(entry.message.toolCallId);
  }
  const live = beforeEntryId === undefined && streaming ? rows(streaming, running).slice(-MAX_RECENT_ROWS) : [];
  const groups: Recent[] = [];
  let count = live.length;
  let firstEntryId: string | undefined;
  for (let index = before - 1; index >= 0; index--) {
    const entry = branch[index]!;
    if (entry.type !== "message") continue;
    const group = rows(entry.message, running, entry.id);
    if (!group.length) continue;
    if (firstEntryId !== undefined && count + group.length > limit) {
      return { recent: [...groups.reverse().flat(), ...live], nextBeforeEntryId: firstEntryId };
    }
    const bounded = group.slice(-MAX_RECENT_ROWS);
    // Streaming rows have no cursor; keep a durable anchor in the first page.
    const overflow = Math.max(0, count + bounded.length - MAX_RECENT_ROWS);
    if (overflow) live.splice(0, overflow);
    groups.push(bounded);
    count += bounded.length - overflow;
    firstEntryId = entry.id;
  }
  return { recent: [...groups.reverse().flat(), ...live] };
}

function rows(message: AgentMessage, running: ReadonlySet<string>, entryId?: string): Recent {
  const source = entryId === undefined ? {} : { entryId };
  if (message.role === "assistant") {
    const items: Recent = [];
    for (const part of message.content) {
      if (part.type === "text" && part.text.trim()) items.push({ role: "assistant", ...source, ...preview(part.text) });
      else if (part.type === "toolCall") items.push({ role: "assistant", ...source, toolCallId: part.id, toolName: part.name,
        ...preview(`${part.name}(${JSON.stringify(part.arguments)})`),
        ...(running.has(part.id) ? { status: "running" } : {}),
      });
    }
    return items;
  }
  if (message.role !== "user" && message.role !== "toolResult") return [];
  const text = typeof message.content === "string" ? message.content : message.content.filter((part) => part.type === "text").map((part) => part.text).join("\n");
  if (message.role === "toolResult") return [{ role: "toolResult", ...source, ...preview(text), toolName: message.toolName, toolCallId: message.toolCallId, isError: message.isError }];
  return text.trim() ? [{ role: "user", ...source, ...preview(text) }] : [];
}

function preview(text: string): { text: string; truncated?: true } {
  let count = 0;
  let units = 0;
  for (const point of text) {
    if (count++ === MAX_RECENT_CHARS) return { text: text.slice(0, units), truncated: true };
    units += point.length;
  }
  return { text };
}
