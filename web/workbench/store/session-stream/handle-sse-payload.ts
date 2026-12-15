import { clearSendProgressChecks } from "./clear-send-progress-checks.ts";
import type { StoreContext } from "../store-context-types.ts";
import { isRecord } from "../../payloads/is-record.ts";
import { ingestSnapshot } from "./ingest-snapshot.ts";
import { handleHostEvent } from "./handle-host-event.ts";

/** A frame of the session stream: a snapshot (bare or wrapped) or a host event (bare or wrapped). */
export function handleSsePayload(ctx: StoreContext, payload: unknown) {
  if (!isRecord(payload)) return false;
  const snapshot = isRecord(payload.snapshot) ? payload.snapshot : Array.isArray(payload.messages) ? payload : null;
  if (snapshot) {
    const accepted = ingestSnapshot(ctx, snapshot);
    if (accepted) clearSendProgressChecks(ctx);
    return accepted;
  }
  if (isRecord(payload.event)) handleHostEvent(ctx, payload.event);
  else if (typeof payload.type === "string") handleHostEvent(ctx, payload);
  return false;
}
