import type { DerivationConfig } from "../../config/derivation/derivation-types.ts";
import { packageLoadId } from "../../plugins/package-load/package-load-id.ts";
import type { LoadablePackage } from "../../plugins/package-load/package-load-types.ts";
import { providerUnloadError } from "../../plugins/package-load/provider-unload-error.ts";
import { resolveDerivedCapabilities } from "./resolve-derived-capabilities.ts";
export function rejectProviderRoleUnload(derivation: DerivationConfig, packages: readonly LoadablePackage[]): void {
  for (const role of Object.values(derivation.roles ?? {})) {
    const capabilities = resolveDerivedCapabilities(derivation, role);
    const provider = packages.find((pkg) => pkg.providerIds.length && capabilities?.[packageLoadId(pkg.source)] === false);
    if (provider) throw providerUnloadError(provider);
  }
}
