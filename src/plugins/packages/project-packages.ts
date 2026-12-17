import type { PluginPackage } from "./package-types.ts";

export function projectPluginPackages(packages: readonly PluginPackage[]) {
  return packages.filter((pkg) => pkg.enabled)
    .map(({ enabled: _enabled, location, ...native }) => location === "host" ? { ...native, extensions: [] } : native);
}
