import type { HostContext } from "../../host/host-state.ts";
import type { KernelMemoryApproval } from "../../../kernel/kernel-types.ts";
import { readDerivedSession } from "../../../sessions/derivation/read-derived-session.ts";
import type { PendingKernelMemory } from "./pending-kernel-memory.ts";

type KernelMemoryRequest = Parameters<KernelMemoryApproval>[0];

export async function approveKernelMemory(ctx: HostContext, pending: PendingKernelMemory, sessionId: string, request: KernelMemoryRequest, signal: AbortSignal): Promise<boolean> {
  const source = ctx.methods.storedSession(sessionId);
  const owner = readDerivedSession(source.manager, ctx.derivation.derivationSchemas)?.owner;
  const label = source.label || sessionId;
  if (!owner) return askUser(ctx, sessionId, label, request, signal);

  signal.throwIfAborted();
  const { requestId, current, max, reason } = request;
  const { promise, resolve, reject } = Promise.withResolvers<boolean>();
  const cancel = () => {
    pending.delete(requestId);
    reject(signal.reason);
  };
  pending.set(requestId, { owner, resolve });
  signal.addEventListener("abort", cancel, { once: true });
  try {
    void ctx.peerMessages.messaging.send(sessionId, { to: owner, expectReply: false, message: [
      `Child session ${label} requests a temporary kernel memory increase from ${current} bytes to ${max}.`,
      `requestId: ${requestId}`,
      "Use kernel_memory_decide with the request_id above. If unsure, ask your parent first.",
      `Reason: ${reason}`,
    ].join("\n") }).catch(reject);
    return await promise;
  } finally {
    signal.removeEventListener("abort", cancel);
    pending.delete(requestId);
  }
}

async function askUser(ctx: HostContext, sessionId: string, label: string, { current, max, reason }: KernelMemoryRequest, signal: AbortSignal) {
  const session = ctx.host.collection.get(sessionId);
  if (!session) throw new Error("The approving session UI is unavailable.");
  signal.throwIfAborted();
  const options = [{ label: "Approve" }, { label: "Reject" }];
  const outcome = await session.extensionUi.ask([{ id: "memory", header: "Temporarily raise kernel memory limit",
    code: "kernel-memory-approval", params: { label, current, max, reason },
    question: `${label}: current limit ${current} bytes, requested ${max}. Reason: ${reason}`,
    options, recommended: 1 }], { signal, timeoutMs: ctx.host.config.session.askTimeoutMs });
  if (!outcome) throw new Error("Kernel memory approval was cancelled.");
  const answer = outcome.kind === "answers" ? outcome.answers[0] : undefined;
  return answer?.autoSelected !== true && answer?.selected.length === 1 && answer.selected[0] === options[0]!.label;
}
