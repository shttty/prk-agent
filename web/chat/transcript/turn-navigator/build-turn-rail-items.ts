import type { SessionHostSnapshot, TurnOutline } from "../../../../src/gateway/wire/web-types.ts";
import { parsePeerMessages } from "../../../../shared/session-messages/parse-peer-messages.ts";
import { PEER_MESSAGE_CUSTOM_TYPE } from "../../../../shared/session-messages/peer-message-constants.ts";
import { readPeerAddresses } from "../../../../shared/session-messages/read-peer-addresses.ts";
import { formatTurnPreview } from "../../../../shared/turn-outline/format-turn-preview.ts";
import { formatUserTurnPrompt } from "../../../../shared/turn-outline/format-user-turn-prompt.ts";
import { TURN_RESPONSE_PREVIEW_LIMIT } from "../../../../shared/turn-outline/turn-outline-constants.ts";
import { isRecord } from "../../../workbench/payloads/is-record.ts";
import { contentText } from "../../conversation/content-text.ts";
import { messageId as fallbackMessageId } from "../../conversation/messages/message-id.ts";
import type { TurnRailItem } from "./turn-navigator-types.ts";

type LoadedTurn = {
  readonly entryId: string | null;
  readonly messageId: string;
  readonly prompt: string;
  response: string;
};

type BuildTurnRailInput = {
  readonly messages: SessionHostSnapshot["messages"] | undefined;
  readonly messageEntryIds: SessionHostSnapshot["messageEntryIds"] | undefined;
  readonly historyBefore: SessionHostSnapshot["historyBefore"];
  readonly turnOutline: TurnOutline | null | undefined;
};

/** Merge backend turnOutline (unloaded earlier turns) with loaded snapshot messages into one ordered rail list. */
export function buildTurnRailItems({ messages, messageEntryIds, historyBefore, turnOutline }: BuildTurnRailInput): TurnRailItem[] {
  const loaded = extractLoadedTurns(messages, messageEntryIds);
  if (!historyBefore || !turnOutline || turnOutline.turns.length === 0) {
    return loaded.map((item, index) => ({
      turn: index + 1,
      entryId: item.entryId,
      key: item.entryId ?? item.messageId,
      prompt: item.prompt,
      response: item.response,
      loaded: true,
      messageId: item.messageId,
    }));
  }
  const loadedByEntryId = new Map<string, LoadedTurn>();
  for (const item of loaded) {
    if (item.entryId) loadedByEntryId.set(item.entryId, item);
  }
  const seen = new Set<string>();
  const items: TurnRailItem[] = [];
  for (const entry of turnOutline.turns) {
    seen.add(entry.entryId);
    const match = loadedByEntryId.get(entry.entryId);
    items.push({
      turn: entry.turn,
      entryId: entry.entryId,
      key: entry.entryId,
      prompt: match ? match.prompt : entry.prompt,
      response: match && match.response ? match.response : entry.response,
      loaded: Boolean(match),
      ...(match ? { messageId: match.messageId } : {}),
    });
  }
  let nextTurn = (items.at(-1)?.turn ?? 0) + 1;
  for (const item of loaded) {
    if (item.entryId && seen.has(item.entryId)) continue;
    items.push({
      turn: nextTurn++,
      entryId: item.entryId,
      key: item.entryId ?? item.messageId,
      prompt: item.prompt,
      response: item.response,
      loaded: true,
      messageId: item.messageId,
    });
  }
  return items;
}

function extractLoadedTurns(
  messages: SessionHostSnapshot["messages"] | undefined,
  messageEntryIds: SessionHostSnapshot["messageEntryIds"] | undefined,
): LoadedTurn[] {
  if (!messages || messages.length === 0) return [];
  const loaded: LoadedTurn[] = [];
  let current: LoadedTurn | null = null;
  for (const [index, item] of messages.entries()) {
    const raw: unknown = item;
    if (!isRecord(raw)) continue;
    const entryId = typeof messageEntryIds?.[index] === "string" ? messageEntryIds[index] : null;
    if (raw.role === "user") {
      current = {
        entryId,
        messageId: fallbackMessageId(raw, index, entryId),
        prompt: formatUserTurnPrompt(asContent(raw.content), false),
        response: "",
      };
      loaded.push(current);
      continue;
    }
    if (raw.role === "custom" && raw.customType === PEER_MESSAGE_CUSTOM_TYPE && raw.display === true) {
      current = {
        entryId,
        messageId: peerMessageId(raw, index, entryId),
        prompt: formatUserTurnPrompt(asContent(raw.content), true),
        response: "",
      };
      loaded.push(current);
      continue;
    }
    if (!current || raw.role !== "assistant") continue;
    const response = formatTurnPreview(asContent(raw.content), TURN_RESPONSE_PREVIEW_LIMIT);
    if (response) current.response = response;
  }
  return loaded;
}

function peerMessageId(raw: Record<string, unknown>, index: number, entryId: string | null): string {
  const peers = parsePeerMessages(contentText(raw.content));
  const addresses = readPeerAddresses(raw.details);
  if (peers && peers.length === addresses.length && addresses[0]) return `peer-${addresses[0].messageId}`;
  return fallbackMessageId(raw, index, entryId);
}

function asContent(value: unknown): string | readonly { readonly type?: unknown; readonly text?: unknown }[] | null {
  if (typeof value === "string" || Array.isArray(value)) return value;
  return null;
}
