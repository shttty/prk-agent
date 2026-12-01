import type { CapabilitySwitches } from "../../config/capabilities/capability-types.ts";
import type { DerivationConfig, DerivationRole } from "../../config/derivation/derivation-types.ts";

export function resolveDerivedCapabilities(config: DerivationConfig, role: DerivationRole | undefined): CapabilitySwitches | undefined {
  if (!config.defaultCapabilities && !role?.capabilities) return undefined;
  return { ...config.defaultCapabilities, ...role?.capabilities };
}
