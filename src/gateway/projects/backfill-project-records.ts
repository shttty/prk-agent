import type { HostContext } from "../host/host-state.ts";
import { rememberProject } from "./remember-project.ts";

export function backfillProjectRecords(ctx: HostContext): void {
  try {
    for (const record of ctx.host.memoryStore.listProjects()) ctx.host.projects.set(record.id, record);
  } catch (error) {
    console.error(`Cannot read project registry: ${String(error)}`);
  }
  const oldest = new Map<string, { name: string; timestamp: string; time: number; hasActive: boolean }>();
  for (const entry of [...ctx.host.history.listAll(), ...ctx.host.history.listArchived()]) {
    if (!entry.projectId || !entry.projectName) continue;
    const timestamp = entry.manager.getHeader()?.timestamp;
    const time = timestamp ? Date.parse(timestamp) : NaN;
    const active = entry.archived === undefined;
    const existing = oldest.get(entry.projectId);
    if (!existing) {
      oldest.set(entry.projectId, {
        name: entry.projectName,
        timestamp: Number.isFinite(time) ? timestamp! : new Date().toISOString(),
        time: Number.isFinite(time) ? time : Infinity,
        hasActive: active,
      });
    } else {
      if (active) existing.hasActive = true;
      if (Number.isFinite(time) && time < existing.time) {
        existing.timestamp = timestamp!;
        existing.time = time;
      }
    }
  }
  for (const [id, { name, timestamp, hasActive }] of oldest) {
    try {
      rememberProject(ctx, { id, name }, { created: timestamp, archived: !hasActive, publish: false });
    } catch (error) {
      console.error(`Cannot register project ${JSON.stringify(id)}: ${String(error)}`);
    }
  }
}
