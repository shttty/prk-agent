import { randomUUID } from "node:crypto";
import type { WorkbenchAdmin } from "../../plugins/sessions/workbench/admin-types.ts";
import type { HostContext } from "../host/host-state.ts";
import type { NativeActionResult } from "../wire/wire-types.ts";
import { unarchiveProject } from "../projects/unarchive-project.ts";
import { WireError } from "../wire/create-error.ts";
import { label as validLabel } from "../wire/fields/is-label.ts";

export function bindWorkbenchAdmin(ctx: HostContext, actor: string): WorkbenchAdmin {
  const requireMain = () => {
    if (!ctx.methods.isMainSession(actor)) throw new WireError("INVALID_REQUEST", "Workbench management requires a main session.");
  };
  const requireControl = (sessionId: string) => {
    requireMain();
    if (!ctx.methods.canControlSession(actor, sessionId)) throw new WireError("INVALID_REQUEST", "Cannot control this session.");
  };
  return {
    createProject(request) { requireMain(); return ctx.methods.createProject(request); },
    updateProject(projectId, defaults) { requireMain(); return ctx.methods.updateProjectDefaults(projectId, defaults); },
    renameProject(projectId, name) { requireMain(); return ctx.methods.renameProject(projectId, name); },
    archiveProject(projectId, request) {
      requireMain();
      if (ctx.methods.archiveProjectPreview(projectId).sessions.some(({ sessionId }) => sessionId === actor)) cannotArchiveCaller();
      return ctx.methods.archiveProject(projectId, request);
    },
    unarchiveProject(projectId) { requireMain(); return unarchiveProject(ctx, projectId); },
    async renameSession(sessionId, label) {
      requireControl(sessionId);
      if (!validLabel(label, ctx.host.config.limits)) throw new WireError("INVALID_REQUEST", "Invalid session label.");
      await ctx.methods.renameSession(sessionId, label);
    },
    async archiveSession(sessionId, request) {
      requireControl(sessionId);
      if (sessionId === actor) cannotArchiveCaller();
      await ctx.methods.archiveSession(sessionId, request);
      const group = ctx.methods.stored(sessionId).archived?.group;
      if (group === undefined) throw new WireError("HOST_ERROR", "Session archive group was not recorded.");
      return { group };
    },
    unarchiveSession(group) { requireMain(); return ctx.methods.unarchive(group); },
    async changeSessionModel(sessionId, change) {
      requireControl(sessionId);
      const args: Record<string, unknown> = change.action === "model" ? { model: change.model } : { level: change.level };
      const result = await ctx.methods.nativeAction(sessionId, { sessionId, requestId: randomUUID(), action: change.action, args }, "session_settings");
      if (result.status !== "completed") throw modelChangeError(change.action, result);
    },
    listInstances() { requireMain(); return ctx.instances.publicTargets; },
    modelCatalog() { requireMain(); return ctx.methods.modelCatalog(); },
    modelCatalogRefresh() { requireMain(); return ctx.methods.modelCatalogRefresh(); },
  };
}

function cannotArchiveCaller(): never {
  throw new WireError("INVALID_REQUEST", "Cannot archive the main session from a tool it is running.");
}

/** The model reads English; it is spelled from the result's code and parameters, which also stay in the details. */
function modelChangeError(action: string, result: NativeActionResult): WireError {
  const reason = result.code ?? "unexpected";
  const params = Object.entries(result.params ?? {}).map(([key, value]) => `${key}=${value}`).join(", ");
  return new WireError("INVALID_REQUEST", `Session ${action} change ${result.status}: ${reason}${params ? ` (${params})` : ""}.`, { reason, ...result.params });
}
