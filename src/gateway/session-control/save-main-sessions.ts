import { randomUUID } from "node:crypto";
import { renameSync, rmSync, writeFileSync } from "node:fs";
import type { HostContext } from "../host/host-state.ts";

export function saveMainSessions(ctx: HostContext, next: ReadonlySet<string>): void {
  const temporary = `${ctx.control.path}.${randomUUID()}.tmp`;
  try {
    writeFileSync(temporary, `${JSON.stringify([...next], null, 2)}\n`);
    renameSync(temporary, ctx.control.path);
    ctx.control.main = next;
  } finally { rmSync(temporary, { force: true }); }
}
