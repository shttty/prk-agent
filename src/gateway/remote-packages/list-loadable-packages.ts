import type { HostContext } from "../host/host-state.ts";
import { listLoadablePackages } from "../../plugins/package-load/list-loadable-packages.ts";
import type { LoadablePackage } from "../../plugins/package-load/package-load-types.ts";
import { resolvedPackages } from "./read-resolved-packages.ts";

/** The enabled Gateway-settings packages with the providers Gateway bootstrap registered for each. */
export function gatewayLoadablePackages(ctx: HostContext): LoadablePackage[] {
  return listLoadablePackages(resolvedPackages(ctx), ctx.models.modelProviders);
}
