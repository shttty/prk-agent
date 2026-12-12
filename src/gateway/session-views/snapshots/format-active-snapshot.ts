import type { HostContext } from "../../host/host-state.ts";
import type { SessionHostSnapshot } from "../../../sessions/host/host-types.ts";
import { projectHistoryPage } from "../history/project-history-page.ts";
import { readModelContextUsage } from "../../../sessions/history/read-model-context-usage.ts";
import { listCellDeliveries } from "../../../sessions/history/kernel-cells/read-deliveries.ts";
import { readNativeSettings } from "../../../sessions/history/read-native-settings.ts";
import { selectedSpeed } from "../../../sessions/session-settings/selected-speed.ts";
import { supportsSpeed } from "../../../sessions/session-settings/supports-speed.ts";

export function decorateSnapshot(ctx: HostContext, sessionId: string, snapshot: SessionHostSnapshot, includeHistory = true): SessionHostSnapshot {
    const entry = ctx.methods.storedSession(sessionId);
  const runtime = ctx.host.collection.get(sessionId);
  const manager = runtime?.session.sessionManager ?? entry.manager;
  const kernelCells = listCellDeliveries(manager, snapshot.kernel?.activeCells);
  const model = runtime?.session.model ? `${runtime.session.model.provider}/${runtime.session.model.id}` : undefined;
  return Object.freeze({
   ...snapshot, main: ctx.methods.isMainSession(sessionId), historyThrough: manager.getLeafId(),
   ...(includeHistory ? projectHistoryPage(ctx, manager) : { messages: [] }),
   ...(kernelCells.length ? { kernelCells } : {}),
   ...(ctx.models.modelFallbacks.get(sessionId) ? { modelFallback: ctx.models.modelFallbacks.get(sessionId) } : {}),
   ...(runtime ? {
    model,
    ...(supportsSpeed(runtime.session.model) ? { speed: selectedSpeed(readNativeSettings(manager, ctx.host.config.limits), model, ctx.host.config.session.defaultSpeed) } : {}),
    thinkingLevel: runtime.session.thinkingLevel,
    toolMode: runtime.toolMode,
    kernelLanguage: snapshot.kernel?.language ?? "python",
    delegation: runtime.delegation,
    localTools: runtime.localTools,
    scopedModels: runtime.session.scopedModels.map((entry) => `${entry.model.provider}/${entry.model.id}`),
    contextUsage: readModelContextUsage(runtime.session) ?? null,
    requiresReload: runtime.requiresReload,
   } : {}),
  });
  }
