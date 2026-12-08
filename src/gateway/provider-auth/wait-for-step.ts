import type { LoginFlowRecord } from "./auth-state.ts";

export function waitForStep(flow: LoginFlowRecord, timeoutMs: number): Promise<void> {
  if (flow.finishedAt !== undefined || flow.pendingPrompt !== null) return Promise.resolve();
  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      flow.waiters.delete(finish);
      resolve();
    };
    const timer = setTimeout(finish, timeoutMs);
    timer.unref?.();
    flow.waiters.add(finish);
  });
}
