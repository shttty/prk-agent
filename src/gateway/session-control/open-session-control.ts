import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { HostContext } from "../host/host-state.ts";
import { isUserSession } from "../derivation/is-user-session.ts";
import { requireLocalMainTargets } from "./require-local-main-targets.ts";
import { routingIdentifier } from "../wire/fields/is-routing-identifier.ts";

export function openSessionControl(ctx: HostContext): void {
  const path = join(ctx.host.paths.home, "main-sessions.json");
  let text: string;
  try { text = readFileSync(path, "utf8"); }
  catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    text = "[]";
  }
  const value: unknown = JSON.parse(text);
  if (!Array.isArray(value) || value.some((id: unknown) => !routingIdentifier(id, ctx.host.config.limits))) {
    throw new Error(`Invalid main session list in ${path}.`);
  }
  ctx.control.path = path;
  ctx.control.main = new Set(value);
  for (const entry of ctx.host.history.list()) {
    if (!ctx.control.main.has(entry.sessionId)) continue;
    let userSession: boolean;
    try { userSession = isUserSession(ctx, entry); }
    catch { continue; } // Workbench reports unreadable histories without obstructing other sessions.
    if (entry.projectId !== undefined || !userSession) {
      throw new Error(`Main session ${entry.sessionId} must be top-level and outside any project.`);
    }
  }
  requireLocalMainTargets(ctx, ctx.instances.targets);
}
