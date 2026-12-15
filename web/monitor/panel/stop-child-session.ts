import { t } from "../../i18n/assemble-i18n.ts";
import type { SessionHostSnapshot } from "../../../src/gateway/wire/web-types.ts";
import { enc } from "./monitor-panel-constants.ts";

export const CHILD_STOP_ARM_MS = 4000;
export const STOPPABLE_CHILD_STATES: ReadonlySet<string> = new Set(["running", "compacting", "background", "blocked"]);

export type ChildStopResult = { ok: true } | { ok: false; message: string };
type ChildStopApi = {
  get: <Reply>(path: string) => Promise<Reply>;
  post: <Reply>(path: string, payload?: unknown) => Promise<Reply>;
};

/** Stop a running or background child session via existing cancel / kernel-interrupt routes without switching into it. */
export async function stopChildSession(api: ChildStopApi, sessionId: string): Promise<ChildStopResult> {
  const base = `/sessions/${enc(sessionId)}`;
  const snapshot = await api.get<SessionHostSnapshot>(base);
  const operationId = snapshot.operation?.operationId;
  const activeCells = snapshot.kernel?.activeCells ?? [];
  if (operationId) {
    const lone = activeCells.length === 1 ? activeCells[0] : undefined;
    const cell = lone ? { kernelId: lone.kernelId, cellId: lone.cellId } : undefined;
    const reply = await api.post<{ status?: string }>(`${base}/cancel`, { operationId, ...(cell ? { cell } : {}) });
    if (reply?.status === "requested" || reply?.status === "already_complete") return { ok: true };
    return { ok: false, message: t("monitor.stop.unavailable") };
  }
  if (activeCells.length) {
    const replies = await Promise.all(activeCells.map((cell) => api.post<{ status?: string }>(`${base}/kernel/interrupt`, {
      kernelId: cell.kernelId,
      cellId: cell.cellId,
    })));
    if (replies.some((reply) => reply?.status === "requested")) return { ok: true };
    return { ok: false, message: t("monitor.stop.inactive") };
  }
  return { ok: false, message: t("monitor.stop.gone") };
}
