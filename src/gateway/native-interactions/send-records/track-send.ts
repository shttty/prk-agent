import { object } from "../../wire/is-record.ts";
import type { QueueCode, SendRecord, SendRecords } from "./send-record-types.ts";
import { rememberSend } from "./remember-send.ts";
import { sessionSendRecords } from "./session-send-records.ts";

/**
 * Run one send under its requestId record. A requestId that was withdrawn, is in flight or was already answered is
 * not run again; only a refused one may be retried.
 */
export async function trackSend(records: SendRecords, sessionId: string, requestId: string, send: (onQueued: (code: QueueCode) => void) => Promise<unknown>): Promise<unknown> {
  const log = sessionSendRecords(records, sessionId);
  const prior = log.entries.get(requestId);
  if (prior?.state === "withdrawn") return { accepted: false, requestId, error: "requestId was withdrawn by a send status query; send again with a new requestId.", code: "request-withdrawn" };
  if (prior && prior.state !== "refused") return { accepted: false, requestId, error: "requestId was already submitted; do not replay.", code: "request-replayed" };
  const settled = Promise.withResolvers<void>();
  rememberSend(log, requestId, { state: "pending", settled: settled.promise });
  const receipt = Promise.withResolvers<unknown>();
  const onQueued = (code: QueueCode) => {
    rememberSend(log, requestId, { state: "queued", code });
    receipt.resolve({ accepted: true, queued: true, code, requestId, sessionId });
    settled.resolve();
  };
  // Target resolution can throw before send returns its promise.
  void Promise.resolve().then(() => send(onQueued)).then((result) => {
    rememberSend(log, requestId, outcome(result));
    receipt.resolve(result);
  }, (error: unknown) => {
    rememberSend(log, requestId, { state: "refused" });
    receipt.reject(error);
  }).finally(settled.resolve);
  return receipt.promise;
}

function outcome(result: unknown): SendRecord {
  // Native command results carry no `accepted` field: the command was answered, not admitted as input.
  if (!object(result) || typeof result.accepted !== "boolean") return { state: "handled" };
  return result.accepted && typeof result.operationId === "string" ? { state: "accepted", operationId: result.operationId } : { state: "refused" };
}
