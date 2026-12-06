import { clearSendProgressChecks } from "./clear-send-progress-checks.ts";
import type { StoreContext } from "../store-context-types.ts";
import { isRecord } from "../../payloads/is-record.ts";
import { ingestSnapshot } from "./ingest-snapshot.ts";
import { handleHostEvent } from "./handle-host-event.ts";

/** A frame of the session stream: a snapshot (bare or wrapped) or a host event (bare or wrapped). */
export function handleSsePayload(ctx: StoreContext, payload: unknown) {
  if (!isRecord(payload)) return;
  const snapshot = isRecord(payload.snapshot) ? payload.snapshot : Array.isArray(payload.messages) ? payload : null;
  if (snapshot) {
    if (ingestSnapshot(ctx, snapshot)) clearSendProgressChecks(ctx);
    return;
  }
  if (isRecord(payload.event)) { handleHostEvent(ctx, payload.event); return; }
  if (typeof payload.type === "string") handleHostEvent(ctx, payload);
}
