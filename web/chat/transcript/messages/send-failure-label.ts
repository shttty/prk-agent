import { t } from "../../../i18n/assemble-i18n.ts";
const MAX_REASON_CHARS = 36;

const REFUSAL_PATTERNS = [
  [/compaction|branch summarization/i, "transcript.refusal.compact"],
  [/closing or reloading/i, "transcript.refusal.closing"],
  [/cancellation is still settling/i, "transcript.refusal.stopping"],
  [/queue must be/i, "transcript.refusal.queue"],
  [/busy; retry when/i, "transcript.refusal.busy"],
  [/closed or read-only|host is closed/i, "transcript.refusal.closed"],
  [/already active/i, "transcript.refusal.active"],
  [/already submitted/i, "transcript.refusal.duplicate"],
  [/withdrawn by a send status/i, "transcript.refusal.withdrawn"],
  [/cannot include references/i, "transcript.refusal.references"],
  [/requires a requestId and text/i, "transcript.refusal.empty"],
  [/invalid queue mode/i, "transcript.refusal.mode"],
] as const;

/** Short visible status for a failed or unknown local send bubble; keeps the full raw error in title. */
export function sendFailureLabel(error?: string): string {
  const raw = typeof error === "string" ? error.replace(/\s+/gu, " ").trim() : "";
  if (!raw || raw === t("transcript.refusal.failed")) return t("transcript.refusal.failed");
  const matched = REFUSAL_PATTERNS.find(([pattern]) => pattern.test(raw))?.[1];
  const detail = matched ? t(matched) : (raw.length > MAX_REASON_CHARS ? `${raw.slice(0, MAX_REASON_CHARS - 1)}…` : raw);
  return t("transcript.refusal.detail", { detail });
}
