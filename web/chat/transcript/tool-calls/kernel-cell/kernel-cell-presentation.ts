import { t } from "../../../../i18n/assemble-i18n.ts";
import { kernelDisplayText } from "../../../../../shared/kernel-output.ts";
import { contentText } from "../../../conversation/content-text.ts";
import type { KernelCellDelivery, KernelSnapshot } from "../../../../../src/gateway/wire/web-types.ts";
import { sameCell } from "./same-cell.ts";
import type { KernelEventMessage } from "./select-kernel-event.ts";

type ActiveCell = KernelSnapshot["activeCells"][number];
type PresentationInput = { sessionId: string | null | undefined; toolCallId: string; delivery?: KernelCellDelivery | null; active?: ActiveCell | null; checkpoint?: KernelEventMessage; finished?: KernelEventMessage };
type CellIdentity = { sessionId?: string; kernelId?: string; cellId?: string; toolCallId?: string; startedAt?: number };

/** The kernel cell a tool row shows: the saved delivery, the live cell, or the Gateway's kernel-event messages. */
export function kernelCellPresentation({ sessionId, toolCallId, delivery, active, checkpoint, finished }: PresentationInput) {
  if (typeof sessionId !== "string") return null;
  const identity: CellIdentity | undefined = delivery || active || finished?.details || checkpoint?.details || undefined;
  const cell = identity && { ...identity, sessionId: identity.sessionId ?? sessionId };
  if (!cell || cell.sessionId !== sessionId || cell.toolCallId !== toolCallId
    || ![cell.sessionId, cell.kernelId, cell.cellId, cell.toolCallId].every((value) => typeof value === "string" && value)) return null;
  const { kernelId = "", cellId = "" } = cell;
  const live = sameCell(cell, active && { ...active, sessionId }) ? active : null;
  const saved = sameCell(cell, delivery && { ...delivery, sessionId }) ? delivery : null;
  const reminder = sameCell(cell, checkpoint?.details) ? checkpoint : null;
  const completion = sameCell(cell, finished?.details) ? finished : null;
  const outcome = completion?.details.outcome ?? saved?.outcome;
  const status: NonNullable<KernelCellDelivery["outcome"]> | "running" =
    outcome === "ok" || outcome === "error" || outcome === "aborted" || outcome === "unknown" ? outcome : "running";
  const details: { elapsedMs?: number; activeMs?: number; truncated?: boolean; imageCount?: number } | null | undefined = status === "running" ? live || reminder?.details || saved : completion?.details || saved;
  const finalText = completion?.outputPreview?.preview ?? contentText(Array.isArray(completion?.content) ? completion.content.slice(1) : completion?.content);
  const visible = completion?.outputPreview ? contentText(completion.content)
    : kernelDisplayText(finalText, completion?.details.kernelFooter, "compactBody");
  const checkpointText = contentText(reminder?.content);
  const finishedAt = completion?.details.finishedAt ?? saved?.finishedAt;
  const elapsedMs = details?.elapsedMs ?? (finishedAt !== undefined && cell.startedAt !== undefined ? finishedAt - cell.startedAt : undefined);
  return { ...cell, sessionId, kernelId, cellId, toolCallId, status, delivery: saved?.delivery || (status === "running" ? "running" : "unconfirmed"),
    output: status === "running" ? live?.output ?? (reminder?.outputPreview ? checkpointText : checkpointText.slice(checkpointText.indexOf("\n") + 1)) : visible ?? finalText,
    originalOutput: visible === undefined ? undefined : finalText,
    kernelResults: visible !== undefined || !completion?.details.kernelFooter ? completion?.details.kernelResults : undefined,
    progress: status === "running" && live?.status === "running" ? live.progress : undefined,
    elapsedMs: elapsedMs ?? 0, activeMs: details?.activeMs, finishedAt, hasTiming: elapsedMs !== undefined,
    taskName: live?.taskName, freezing: status === "running" && live?.status === "freezing",
    lastCallback: completion?.details.lateCallbacks?.at(-1)?.name,
    waitingForAsk: status === "running" && live?.waitingForAsk === true,
    language: saved?.language ?? live?.language, mode: live?.mode,
    stopping: status === "running" && live?.status === "stopping",
    truncated: details?.truncated === true, imageCount: details?.imageCount ?? 0,
    reason: completion?.details.cause || saved?.cause ? t("toolCalls.delivery.restarted") : completion?.details.reason ?? saved?.reason,
    notice: saved?.delivery === "unsaved" ? t("toolCalls.delivery.unsaved")
      : saved?.delivery === "unconfirmed" ? t("toolCalls.delivery.unconfirmed")
      : saved?.delivery === "unknown" ? t("toolCalls.delivery.unknown") : undefined,
    checkpoint: reminder?.details ?? saved?.lastCheckpoint,
  };
}

export type KernelCellView = NonNullable<ReturnType<typeof kernelCellPresentation>>;
