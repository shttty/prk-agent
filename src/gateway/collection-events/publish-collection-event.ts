import type { HostContext } from "../host/host-state.ts";
import type { GatewayCollectionEvent } from "../instance-environments/environment-types.ts";

export function publishCollectionEvent(ctx: HostContext, event: GatewayCollectionEvent): void {
  const failed = () => { console.error(`[${new Date().toISOString()}] Gateway collection observer failed; the durable operation remains authoritative.`); };
  for (const listener of [...ctx.events.listeners]) {
    try { void Promise.resolve(listener(event)).catch(failed); }
    catch { failed(); }
  }
}
