import { object } from "../../gateway/wire/is-record.ts";
import type { DerivationChange, ResolvedDerivationConfig } from "./derivation-types.ts";
import { parseDerivationConfig } from "./parse-config.ts";
import { invalid } from "./reject-invalid-config.ts";

/** Parse a `{derivation, delegation}` settings change; any other field is rejected. */
export function parseDerivationChange(request: unknown): DerivationChange<ResolvedDerivationConfig> {
  if (!object(request) || Object.keys(request).some((key) => key !== "derivation" && key !== "delegation") || !object(request.derivation)) {
    invalid("settings require exactly {derivation: object, delegation}");
  }
  const derivation = parseDerivationConfig(request);
  if (typeof request.delegation !== "string" || derivation.delegationPolicies[request.delegation]?.scope !== "session") invalid("delegation must reference a configured delegation policy with scope session");
  return { derivation, delegation: request.delegation };
}
