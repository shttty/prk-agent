import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { HostContext } from "../host/host-state.ts";
import type { HostPluginPackage } from "../../plugins/packages/package-types.ts";
import { resolvePluginPackages } from "../../plugins/packages/resolve-packages.ts";

/**
 * Settings packages resolved once per global settings.json text; savePackages and capability
 * refresh drop them so installs and manifest updates made through PRK are read again.
 */
export function resolvedPackages(ctx: HostContext): HostPluginPackage[] {
  const settings = settingsText(join(ctx.host.paths.agentDir, "settings.json"));
  if (ctx.packages.resolved?.settings !== settings) {
    ctx.packages.resolved = { settings, packages: resolvePluginPackages(ctx.host.paths.home, ctx.host.paths.agentDir) };
  }
  return [...ctx.packages.resolved.packages];
}

function settingsText(path: string): string {
  try { return readFileSync(path, "utf8"); }
  catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return "";
    throw error;
  }
}
