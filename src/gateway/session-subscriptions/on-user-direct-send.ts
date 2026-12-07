import type { HostContext } from "../host/host-state.ts";
import { replaceSubscriptions } from "./replace-subscriptions.ts";

export function onUserDirectSend(ctx: HostContext, sessionId: string): void {
  const rows = ctx.subscriptions.rows.filter(({ target }) => target !== sessionId);
  if (rows.length === ctx.subscriptions.rows.length) return;
  try { replaceSubscriptions(ctx, rows); }
  catch (error) {
    // Input has already been accepted. Do not tell the client it was refused or eligible for replay.
    console.error(`[${new Date().toISOString()}] Gateway could not save automatic unsubscription for direct input to ${sessionId}: ${String(error)}`);
  }
}
