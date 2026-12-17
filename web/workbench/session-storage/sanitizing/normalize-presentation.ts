import type { Presentation, PresentationAnchor } from "../session-storage-types.ts";
import { isRecord } from "../../payloads/is-record.ts";
import { MAX_TOOL_KEYS } from "../session-storage-constants.ts";
import { safeScrollTop } from "./safe-scroll-top.ts";

export function normalizePresentation(value: unknown): Presentation {
  const raw = isRecord(value) ? value : {};
  return {
    scrollTop: safeScrollTop(raw.scrollTop),
    anchor: normalizeAnchor(raw.anchor),
    atEnd: raw.atEnd !== false,
    openedTools: Array.isArray(raw.openedTools)
      ? raw.openedTools.filter((key): key is string => typeof key === "string").slice(-MAX_TOOL_KEYS)
      : [],
  };
}

function normalizeAnchor(value: unknown): PresentationAnchor | null {
  if (!isRecord(value) || typeof value.key !== "string") return null;
  return {
    key: value.key.slice(0, 512),
    offset: typeof value.offset === "number" && Number.isFinite(value.offset) ? value.offset : 0,
  };
}
