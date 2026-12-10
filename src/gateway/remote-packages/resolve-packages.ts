import type { HostContext } from "../host/host-state.ts";
import { resolvedPackages } from "./read-resolved-packages.ts";

export function remoteConfiguration(ctx: HostContext, instance: string) {
  return {
    packages: resolvedPackages(ctx),
    packageErrors: ctx.packages.remoteCatalogStatuses.get(instance),
  };
}
