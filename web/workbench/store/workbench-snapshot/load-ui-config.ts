import type { StoreContext } from "../store-context-types.ts";
import { getJson } from "../requests/get-json.ts";
import { isRecord } from "../../payloads/is-record.ts";
import { startUiTelemetry } from "../telemetry/start-ui-telemetry.ts";
import { patch } from "../updates/patch.ts";

/** Web-local UI config (`GET /api/ui`); a failed read keeps the defaults. */
export async function loadUiConfig(ctx: StoreContext) {
  try {
    const ui = await getJson(`${ctx.apiRoot}/ui`);
    if (ctx.disposed || !isRecord(ui)) return;
    if (typeof ui.sessionDisplayCacheSize === "number" && Number.isSafeInteger(ui.sessionDisplayCacheSize) && ui.sessionDisplayCacheSize > 0) ctx.sessionDisplayCacheSize = ui.sessionDisplayCacheSize;
    ctx.state.telemetry?.dispose();
    patch(ctx, {
      telemetry: ui.telemetryEnabled === true ? startUiTelemetry(`${ctx.apiRoot}/ui/telemetry`) : null,
      extensionUiRenderIntervalMs: typeof ui.extensionUiRenderIntervalMs === "number" ? ui.extensionUiRenderIntervalMs : null,
      gatewayRestartUnit: typeof ui.gatewayRestartUnit === "string" ? ui.gatewayRestartUnit : null,
      authEnabled: ui.authEnabled === true,
    });
  } catch { /* browser defaults apply */ }
}
