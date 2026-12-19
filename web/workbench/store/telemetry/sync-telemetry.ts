import type { StoreContext } from "../store-context-types.ts";
import { patch } from "../updates/patch.ts";
import { isRecord } from "../../payloads/is-record.ts";
import { postJson } from "../requests/post-json.ts";
import { requestJson } from "../requests/request-json.ts";
import { applyTelemetry } from "./apply-telemetry.ts";

export async function syncTelemetry(ctx: StoreContext, enabled?: boolean) {
  if (ctx.state.telemetryReports === "loading") return;
  const path = `${ctx.apiRoot}/ui/telemetry`;
  patch(ctx, { telemetryReports: "loading" });
  try {
    if (enabled !== undefined) {
      const reply = await postJson(path, { enabled }, 5000);
      if (!isRecord(reply) || reply.enabled !== enabled) throw new Error("Telemetry change not confirmed");
      applyTelemetry(ctx, enabled);
    }
    const view = await requestJson(path, { timeoutMs: 5000 });
    if (!isRecord(view) || typeof view.enabled !== "boolean" || !Array.isArray(view.reports)) throw new Error("Invalid telemetry response");
    applyTelemetry(ctx, view.enabled);
    patch(ctx, { telemetryReports: view.reports.length });
  } catch {
    patch(ctx, { telemetryReports: "failed" });
  }
}
