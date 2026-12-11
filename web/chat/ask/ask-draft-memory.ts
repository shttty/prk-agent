import { isRecord } from "../../workbench/payloads/is-record.ts";
import type { AskState, Draft } from "./ask-types.ts";

export const ASK_DRAFT_STORAGE_KEY = "prk.ask-drafts.v1";

const DEFAULT_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const DEFAULT_MAX_ENTRIES = 64;

type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;
type StoredEntry = { state: AskState; updatedAt: number };
type AskDraftStoreOptions = { storage?: StorageLike | null; now?: () => number; ttlMs?: number; maxEntries?: number };

function defaultStorage(): StorageLike | null {
  try { return typeof window === "undefined" ? null : window.localStorage ?? null; } catch { return null; }
}

function parseDraft(value: unknown): Draft | null {
  if (!isRecord(value)) return null;
  if (!Array.isArray(value.selected) || !value.selected.every((item) => typeof item === "number" && Number.isSafeInteger(item) && item >= 0)) return null;
  if (value.pick !== "option" && value.pick !== "other") return null;
  if (!isRecord(value.custom) || typeof value.custom.text !== "string") return null;
  if (!isRecord(value.note) || typeof value.note.text !== "string") return null;
  const row = value.note.row;
  if (row !== null && (typeof row !== "number" || !Number.isSafeInteger(row) || row < 0)) return null;
  return { selected: [...value.selected], pick: value.pick, custom: { text: value.custom.text }, note: { row, text: value.note.text } };
}

function parseAskState(value: unknown): AskState | null {
  if (!isRecord(value) || typeof value.tab !== "number" || !Number.isSafeInteger(value.tab) || value.tab < 0) return null;
  if (!isRecord(value.drafts) || !isRecord(value.cursors)) return null;
  const drafts: Record<string, Draft> = {};
  for (const [qid, rawDraft] of Object.entries(value.drafts)) {
    const draft = parseDraft(rawDraft);
    if (!draft) return null;
    drafts[qid] = draft;
  }
  const cursors: Record<string, number> = {};
  for (const [qid, rawCursor] of Object.entries(value.cursors)) {
    if (typeof rawCursor !== "number" || !Number.isSafeInteger(rawCursor) || rawCursor < 0) return null;
    cursors[qid] = rawCursor;
  }
  return { drafts, tab: value.tab, cursors };
}

function parseStoredEntry(value: unknown, now: number, ttlMs: number): StoredEntry | null {
  if (!isRecord(value) || typeof value.updatedAt !== "number" || !Number.isFinite(value.updatedAt)) return null;
  if (now - value.updatedAt > ttlMs) return null;
  const state = parseAskState(value.state);
  return state ? { state, updatedAt: value.updatedAt } : null;
}

/** Persistent ask-card draft store backed by localStorage, with TTL, bounded entry count and memory fallback. */
export function createAskDraftStore(options: AskDraftStoreOptions = {}) {
  const hasExplicitStorage = Object.hasOwn(options, "storage");
  const now = options.now ?? (() => Date.now());
  const ttlMs = options.ttlMs ?? DEFAULT_TTL_MS;
  const maxEntries = options.maxEntries ?? DEFAULT_MAX_ENTRIES;
  const memory = new Map<string, StoredEntry>();

  const resolveStorage = (): StorageLike | null => (hasExplicitStorage ? options.storage ?? null : defaultStorage());

  const readAll = (): { entries: Map<string, StoredEntry>; dirty: boolean } => {
    const timestamp = now();
    const storage = resolveStorage();
    if (!storage) {
      const entries = new Map<string, StoredEntry>();
      let dirty = false;
      for (const [key, entry] of memory) {
        if (timestamp - entry.updatedAt <= ttlMs) entries.set(key, entry);
        else dirty = true;
      }
      return { entries, dirty };
    }
    try {
      const raw = storage.getItem(ASK_DRAFT_STORAGE_KEY);
      if (raw === null) return { entries: new Map(), dirty: false };
      const parsed: unknown = JSON.parse(raw);
      if (!isRecord(parsed)) return { entries: new Map(), dirty: true };
      const entries = new Map<string, StoredEntry>();
      let dirty = false;
      for (const [key, value] of Object.entries(parsed)) {
        const entry = parseStoredEntry(value, timestamp, ttlMs);
        if (entry) entries.set(key, entry);
        else dirty = true;
      }
      return { entries, dirty };
    } catch {
      const entries = new Map<string, StoredEntry>();
      for (const [key, entry] of memory) if (timestamp - entry.updatedAt <= ttlMs) entries.set(key, entry);
      return { entries, dirty: false };
    }
  };

  const writeAll = (entries: Map<string, StoredEntry>) => {
    const timestamp = now();
    const kept = [...entries.entries()]
      .filter(([, entry]) => timestamp - entry.updatedAt <= ttlMs)
      .sort((left, right) => right[1].updatedAt - left[1].updatedAt)
      .slice(0, maxEntries);
    memory.clear();
    for (const [key, entry] of kept) memory.set(key, entry);
    const storage = resolveStorage();
    if (!storage) return;
    try {
      if (!kept.length) { storage.removeItem(ASK_DRAFT_STORAGE_KEY); return; }
      storage.setItem(ASK_DRAFT_STORAGE_KEY, JSON.stringify(Object.fromEntries(kept)));
    } catch {
      // Storage unavailable or full: in-memory cache stays authoritative for this tab.
    }
  };

  return {
    keyOf: (session: string, id: string) => `${session}:${id}`,
    get(key: string): AskState | undefined {
      const { entries, dirty } = readAll();
      if (dirty) writeAll(entries);
      return entries.get(key)?.state;
    },
    set(key: string, state: AskState) {
      const { entries } = readAll();
      entries.set(key, { state, updatedAt: now() });
      writeAll(entries);
    },
    delete(key: string) {
      const { entries, dirty } = readAll();
      if (entries.delete(key) || dirty) writeAll(entries);
    },
    prune(session: string, liveIds: readonly string[]) {
      const { entries, dirty } = readAll();
      let changed = dirty;
      if (session) {
        const prefix = `${session}:`;
        const live = new Set(liveIds);
        for (const key of [...entries.keys()]) {
          if (key.startsWith(prefix) && !live.has(key.slice(prefix.length))) {
            entries.delete(key);
            changed = true;
          }
        }
      }
      if (changed) writeAll(entries);
    },
  };
}

export const saved = createAskDraftStore();
