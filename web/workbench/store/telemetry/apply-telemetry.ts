import type { StoreContext } from "../store-context-types.ts";
import { patch } from "../updates/patch.ts";
import { startUiTelemetry } from "./start-ui-telemetry.ts";

export function applyTelemetry(ctx: StoreContext, enabled: boolean) {
  if (ctx.disposed || enabled === Boolean(ctx.state.telemetry)) return;
  ctx.state.telemetry?.dispose();
  patch(ctx, { telemetry: enabled ? startUiTelemetry(ctx) : null });
}
