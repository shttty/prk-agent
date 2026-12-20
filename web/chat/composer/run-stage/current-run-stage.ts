import { t } from "../../../i18n/assemble-i18n.ts";
import { isBusy } from "../../conversation/is-busy.ts";
import { toolTitle } from "../../transcript/tool-calls/tool-title.ts";
import type { WorkbenchState } from "../../../workbench/store/store-types.ts";

/** Shared by the composer and the transcript. An admitted run alone says nothing about provider I/O. */
export function currentRunStage(state: WorkbenchState): { stage: string; text: string } | null {
  const { session, selectedSessionId } = state;
  const row = selectedSessionId ? state.sessions.get(selectedSessionId) : undefined;
  const busy = isBusy(state);
  if (session.connection !== "connected" && (busy || row?.asking || row?.blocked || session.pending.has("reconnecting") || session.nativeFeedback.some((item) => item.status === "running"))) {
    if (session.pending.has("reconnecting")) return { stage: "reconnecting", text: t("composer.stage.reconnecting") };
    if (session.connection === "disconnected") return { stage: "disconnected", text: t("composer.stage.disconnected") };
    return { stage: "connecting", text: t("composer.stage.connecting") };
  }
  if (session.snapshot?.state === "cancel_requested") return { stage: "cancelling", text: t("composer.stage.cancelling") };
  if (row?.asking && row.blocked) return { stage: "asking", text: t("composer.stage.asking") };
  if (row?.blocked) return { stage: "blocked", text: t("composer.stage.blocked") };
  if (!busy) {
    // Ordinary sends have their own bubble; only commands need a pre-admission label.
    const command = session.pending.has("sending") && [...session.localMessages.values()].some((entry) => entry.status === "sending" && !entry.optimistic);
    return command ? { stage: "sending", text: t("composer.stage.sending") } : null;
  }
  const record = session.runStage;
  if (session.snapshot?.compacting || session.snapshot?.operation?.kind === "compact" || record?.stage === "compacting") return { stage: "compacting", text: t("composer.stage.compacting") };
  if (record?.stage === "preparing") return { stage: record.stage, text: t("composer.stage.preparing") };
  if (record?.stage === "waiting") return { stage: record.stage, text: t("composer.stage.waiting") };
  if (record?.stage === "thinking") return { stage: record.stage, text: t("composer.stage.thinking") };
  if (record?.stage === "output") return { stage: record.stage, text: t("composer.stage.output") };
  if (record?.stage === "tool") {
    const tool = record.tools.at(-1);
    return { stage: record.stage, text: t("composer.stage.tool", { title: tool?.title || toolTitle(tool?.name ?? "") }) };
  }
  if (record?.stage === "retry") return { stage: record.stage, text: record.attempt ? t("composer.stage.attempt", { count: record.attempt }) : t("composer.stage.retry") };
  // A fresh snapshot can have no event clock. Report the observable wait, not a provider request.
  const operation = session.snapshot?.operation;
  if (row?.retryPending || session.snapshot?.retryPending) return { stage: "retry", text: t("composer.stage.retry") };
  if (operation) {
    for (const run of session.toolRuns.values()) {
      if (run.operationId === operation.operationId && !run.ended && !run.unknown) return { stage: "tool", text: t("composer.stage.tool", { title: toolTitle(run.toolName) }) };
    }
    const segment = session.streams.get(operation.operationId)?.at(-1);
    if (!segment?.text) return { stage: "waiting", text: t("composer.stage.waiting") };
  }
  return { stage: "processing", text: t("composer.stage.processing") };
}
