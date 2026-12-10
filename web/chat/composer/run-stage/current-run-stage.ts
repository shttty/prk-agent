import { isBusy } from "../../conversation/is-busy.ts";
import { toolTitle } from "../../transcript/tool-calls/tool-title.ts";
import type { WorkbenchState } from "../../../workbench/store/store-types.ts";
/**
 * The operation's live stage, or a command awaiting admission. Ordinary sends show status in their own bubbles.
 * Null when idle.
 */
export function currentRunStage(state: WorkbenchState): { stage: string; text: string } | null {
  if (state.session.pending.has("sending") && [...state.session.localMessages.values()].some((entry) => entry.status === "sending" && !entry.optimistic)) {
    return { stage: "sending", text: "发送中…" };
  }
  if (!isBusy(state)) return null;
  if (state.session.snapshot?.compacting === true || state.session.snapshot?.operation?.kind === "compact") return { stage: "compacting", text: "压缩中…" };
  const record = state.session.runStage;
  if (record?.stage === "thinking") return { stage: "thinking", text: "思考中…" };
  if (record?.stage === "output") return { stage: "output", text: "输出中…" };
  if (record?.stage === "tool") return { stage: "tool", text: `调用工具 · ${toolTitle(record.tools?.at(-1)?.name ?? "")}` };
  if (record?.stage === "retry") return { stage: "retry", text: `重试中（第 ${record.attempt} 次）…` };
  return { stage: "waiting", text: "等待模型响应…" };
}
