import { t } from "../../../../i18n/assemble-i18n.ts";
import { isPayload } from "../../../payload/is-payload.ts";
import type { Payload } from "../../../payload/is-payload.ts";
// Bodies written by the Gateway's derivation lifecycle (docs/wire/sessions.md): a one-line tag, then one JSON object.
// eslint-disable-next-line no-restricted-syntax -- Parse the Gateway peer envelope.
const RESULT = /^\[派生会话任务结果 \/ child=([^\s/\]]+) \/ task=([^\s/\]]+) \/ result=([^\s/\]]+)\]\n/;
// eslint-disable-next-line no-restricted-syntax -- Parse the Gateway peer envelope.
const FAILURE = /^\[派生会话运行失败 \/ child=([^\s/\]]+)\]\n/;
// eslint-disable-next-line no-restricted-syntax -- Parse the Gateway peer envelope.
const STATUS = /^\[会话状态变化 \/ target=([^\s/\]]+) \/ event=([^\s/\]]+)( \/ no-result)?\]\n/;
// Formats the target image route serves.
const IMAGE = /\.(?:png|jpe?g|gif|webp)$/i;

export type PeerBody =
  | { kind: "text" }
  | { kind: "status"; child: string; event: string; outcome: string; summary: string; excerptId?: string }
  | { kind: "result"; child: string; taskId: string; resultId: string; summary: string; artifacts: { path: string; image: boolean }[]; patchStats: string; finishedAt: number | null; startedAt: number | null }
  | { kind: "failure"; child: string; status: string; summary: string; detail: string };

const TEXT: PeerBody = { kind: "text" };
const REPORTS: [RegExp, (tag: RegExpExecArray, data: Payload | null) => PeerBody][] = [
  [STATUS, projectStatus], [RESULT, projectResult], [FAILURE, projectFailure],
];

/** Project only Gateway-shaped notices matching the sender; malformed or quoted bodies stay ordinary messages. */
export function projectPeerBody(body: unknown, sender?: string): PeerBody {
  if (typeof body !== "string") return TEXT;
  for (const [pattern, project] of REPORTS) {
    const tag = pattern.exec(body);
    if (!tag) continue;
    if (sender !== undefined && tag[1] !== sender) return TEXT;
    return project(tag, readObject(body.slice(tag[0].length)));
  }
  return TEXT;
}

function projectStatus([, child = "", event = "", noResult]: RegExpExecArray, data: Payload | null): PeerBody {
  if (!data || data.sessionId !== child || data.event !== event || Boolean(noResult) !== (data.reason === "idle_without_result")) return TEXT;
  if (noResult && (event !== "idle" || data.resultSubmitted !== false || data.outcome !== "completed")) return TEXT;
  let outcome: string;
  let reason: unknown;
  switch (event) {
    case "idle":
      outcome = noResult ? t("transcript.peer.idleMissing") : data.outcome === "cancelled" ? t("transcript.peer.cancelled")
        : data.outcome === "completed" ? t("transcript.peer.idle") : t("transcript.peer.unknown");
      break;
    case "blocked":
      outcome = data.asking ? t("transcript.peer.asking") : t("transcript.peer.blocked");
      reason = data.waitSummary;
      break;
    case "stopped":
      outcome = t("transcript.peer.stopped");
      reason = data.error;
      break;
    case "kernel_exited":
      outcome = t("transcript.peer.exited");
      reason = data.reason;
      break;
    case "closed": outcome = t("transcript.peer.closed"); break;
    case "archived": outcome = t("transcript.peer.archived"); break;
    default: return TEXT;
  }
  const status: Extract<PeerBody, { kind: "status" }> = { kind: "status", child, event, outcome, summary: "" };
  if (typeof reason === "string" && reason.trim()) return { ...status, summary: reason };
  if (typeof data.lastReply === "string" && data.lastReply.trim()) {
    const excerptId = typeof data.lastReplyEntryId === "string" ? `reply:${data.lastReplyEntryId}` : undefined;
    return { ...status, summary: data.lastReply, excerptId };
  }
  const call = data.lastToolCall;
  if (isPayload(call) && typeof call.toolName === "string" && typeof call.toolCallId === "string") {
    return { ...status, summary: t("transcript.peer.last", { tool: call.toolName }), excerptId: `tool:${call.toolCallId}` };
  }
  return status;
}

function projectResult([, child = "", taskId = "", resultId = ""]: RegExpExecArray, data: Payload | null): PeerBody {
  const result = data?.result;
  if (!data || data.child !== child || data.taskId !== taskId || !isPayload(result) || result.id !== resultId
    || typeof result.summary !== "string" || !result.summary.trim()) return TEXT;
  const patch = result.patch;
  return {
    kind: "result", child, taskId, resultId, summary: result.summary,
    artifacts: Array.isArray(result.artifacts)
      ? result.artifacts.filter((path): path is string => typeof path === "string" && Boolean(path)).map((path) => ({ path, image: IMAGE.test(path) })) : [],
    patchStats: isPayload(patch) && typeof patch.stats === "string" && patch.stats.trim() ? patch.stats : "",
    finishedAt: typeof result.finishedAt === "number" && Number.isFinite(result.finishedAt) ? result.finishedAt : null,
    startedAt: typeof result.startedAt === "number" && Number.isFinite(result.startedAt) ? result.startedAt : null,
  };
}

function projectFailure([, child = ""]: RegExpExecArray, data: Payload | null): PeerBody {
  if (!data || data.sessionId !== child || typeof data.summary !== "string" || !data.summary.trim()) return TEXT;
  return { kind: "failure", child, status: typeof data.type === "string" ? data.type : "failed", summary: data.summary, detail: JSON.stringify(data, null, 2) };
}

function readObject(text: string): Payload | null {
  try {
    // Boundary: the body came off the wire.
    const value: unknown = JSON.parse(text);
    return isPayload(value) ? value : null;
  } catch { return null; }
}
