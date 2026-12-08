import type { ProviderAuthState } from "./auth-state.ts";
import { FINISHED_RETENTION_MS, MAX_FINISHED_FLOWS } from "./auth-constants.ts";

export function pruneFlows(state: ProviderAuthState, now = Date.now()): void {
  const finished: Array<[string, number]> = [];
  for (const [id, flow] of state.flows) {
    if (flow.finishedMs === undefined) continue;
    if (now - flow.finishedMs > FINISHED_RETENTION_MS) state.flows.delete(id);
    else finished.push([id, flow.finishedMs]);
  }
  if (finished.length <= MAX_FINISHED_FLOWS) return;
  finished.sort((a, b) => a[1] - b[1]);
  const excess = finished.length - MAX_FINISHED_FLOWS;
  for (let index = 0; index < excess; index += 1) {
    const entry = finished[index];
    if (entry) state.flows.delete(entry[0]);
  }
}
