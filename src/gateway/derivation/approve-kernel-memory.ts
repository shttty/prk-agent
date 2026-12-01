import type { HostContext } from "../host/host-state.ts";
import { readDerivedSession } from "../../sessions/derivation/read-derived-session.ts";

export async function approveKernelMemory(ctx: HostContext, sessionId: string, current: string, max: string, reason: string, signal: AbortSignal) {
  const source = ctx.methods.storedSession(sessionId);
  const owner = readDerivedSession(source.manager, ctx.derivation.derivationSchemas)?.owner;
  const approver = ctx.host.collection.get(owner ?? sessionId);
  if (!approver) throw new Error("The approving session UI is unavailable.");
  if (owner) await ctx.peerMessages.messaging.send(sessionId, { to: owner, expectReply: false,
    message: `子会话 ${source.label || sessionId} 申请临时调高 kernel 内存至 ${max}，由用户在此会话界面审批。` });
  signal.throwIfAborted();
  const outcome = await approver.extensionUi.ask([{ id: "memory", header: "临时调高 kernel 内存",
    question: `${source.label || sessionId}：当前上限 ${current} 字节，申请 ${max}。理由：${reason}`,
    options: [{ label: "同意" }, { label: "拒绝" }], recommended: 1 }], { signal, timeoutMs: ctx.host.config.session.askTimeoutMs });
  const answer = outcome?.kind === "answers" ? outcome.answers[0] : undefined;
  return answer?.autoSelected !== true && answer?.selected.length === 1 && answer.selected[0] === "同意";
}
