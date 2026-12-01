import type { PendingKernelMemory } from "./pending-kernel-memory.ts";

export function decideKernelMemory(pending: PendingKernelMemory, sessionId: string, requestId: string, approve: boolean): void {
  const request = pending.get(requestId);
  if (!request) throw new Error("Kernel memory request is not pending.");
  if (request.owner !== sessionId) throw new Error("Only the designated parent session can decide this kernel memory request.");
  pending.delete(requestId);
  request.resolve(approve);
}
