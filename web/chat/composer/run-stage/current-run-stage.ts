import { isBusy } from "../../conversation/is-busy.ts";
import { toolTitle } from "../../transcript/tool-calls/tool-title.ts";
import type { WorkbenchState } from "../../../workbench/store/store-types.ts";

/** Shared by the composer and the transcript. An admitted run alone says nothing about provider I/O. */
export function currentRunStage(state: WorkbenchState): { stage: string; text: string } | null {
  const { session, selectedSessionId } = state;
  const row = selectedSessionId ? state.sessions.get(selectedSessionId) : undefined;
  const busy = isBusy(state);
  if (session.connection !== "connected" && (busy || row?.asking || row?.blocked || session.nativeFeedback.some((item) => item.status === "running"))) {
    if (session.connection === "connecting" && !session.pending.has("reconnecting")) return { stage: "connecting", text: "正在连接会话" };
    // A retrying drop shows only once it outlasts the connection grace (its banner is up); until then the run reads as before.
    if (session.connection === "disconnected" || session.banner?.connection === "session") return { stage: "disconnected", text: session.connection === "connecting" ? "网页连接中断，正在重连" : "网页已断连" };
  }
  if (session.snapshot?.state === "cancel_requested") return { stage: "cancelling", text: "正在停止…" };
  if (row?.asking && row.blocked) return { stage: "asking", text: "等待你回答" };
  if (row?.blocked) return { stage: "blocked", text: "等待你处理" };
  if (!busy) {
    // Ordinary sends have their own bubble; only commands need a pre-admission label.
    const command = session.pending.has("sending") && [...session.localMessages.values()].some((entry) => entry.status === "sending" && !entry.optimistic);
    return command ? { stage: "sending", text: "发送中…" } : null;
  }
  const record = session.runStage;
  if (session.snapshot?.compacting || session.snapshot?.operation?.kind === "compact" || record?.stage === "compacting") return { stage: "compacting", text: "压缩中" };
  if (record?.stage === "preparing") return { stage: record.stage, text: "准备中" };
  if (record?.stage === "waiting") return { stage: record.stage, text: "等待模型首个输出" };
  if (record?.stage === "thinking") return { stage: record.stage, text: "思考中" };
  if (record?.stage === "output") return { stage: record.stage, text: "正在生成" };
  if (record?.stage === "tool") {
    const tool = record.tools.at(-1);
    return { stage: record.stage, text: `执行工具 · ${tool?.title || toolTitle(tool?.name ?? "")}` };
  }
  if (record?.stage === "retry") return { stage: record.stage, text: record.attempt ? `正在重试 · 第 ${record.attempt} 次` : "正在重试" };
  return { stage: "processing", text: "处理中" };
}
