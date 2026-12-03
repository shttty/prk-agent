import type { HostContext } from "../host/host-state.ts";
import type { GatewaySessionHost } from "../host/host-types.ts";
import type { StoredSession } from "../../sessions/history/history-types.ts";
import { WireError } from "../wire/create-error.ts";

export async function purgeArchive(ctx: HostContext, group: Parameters<GatewaySessionHost["purgeArchive"]>[0], request: Parameters<GatewaySessionHost["purgeArchive"]>[1]): ReturnType<GatewaySessionHost["purgeArchive"]> {
      if (ctx.lifecycle.closing) throw new WireError("BUSY", "Gateway is shutting down.");
      if (request?.confirm !== true) throw new WireError("INVALID_REQUEST", "Permanent deletion requires explicit confirmation.");
      const members = ctx.host.history.listArchived().filter((entry) => entry.archived?.group === group);
      if (!members.length) throw new WireError("NOT_FOUND", "Archive group is not managed by this Gateway.");
      // Release is idempotent: a failure leaves every history in place, and purging again finishes the rest.
      for (const entry of members) await releaseUploads(ctx, entry);
      await ctx.methods.runtimeChange(async () => { for (const entry of members) ctx.host.history.delete(entry.sessionId); });
      console.error(`[${new Date().toISOString()}] Archive group ${group} purged: ${members.length} session(s), SDK files deleted.`);
      if (members.some(({ sessionId }) => ctx.methods.isMainSession(sessionId))) {
        const remaining = new Set(ctx.control.main);
        for (const { sessionId } of members) remaining.delete(sessionId);
        ctx.methods.saveMainSessions(remaining);
      }
      for (const entry of members) ctx.methods.publish("session_purged", entry, { group });
      return { ok: true };
    }

async function releaseUploads(ctx: HostContext, entry: StoredSession): Promise<void> {
  if (!ctx.instances.targets.some((target) => target.id === entry.target)) {
    console.error(`[${new Date().toISOString()}] Session ${entry.sessionId} is purged without releasing its uploads: target ${entry.target} is no longer configured.`);
    return;
  }
  await ctx.workspace.files.releaseUploads({ target: entry.target, sessionId: entry.sessionId, cwd: "/" });
}
