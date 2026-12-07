import { object } from "../../gateway/wire/is-record.ts";
import { DELEGATION_LEVELS, type DelegationLevel } from "../session/delegation-levels.ts";
import type { DerivationChange } from "./derivation-types.ts";
import { parseDerivationConfig } from "./parse-config.ts";
import { invalid } from "./reject-invalid-config.ts";

/** Parse a `{derivation, delegation}` settings change; any other field is rejected. */
export function parseDerivationChange(request: unknown): DerivationChange {
  if (!object(request) || Object.keys(request).some((key) => key !== "derivation" && key !== "delegation") || !object(request.derivation)) {
    invalid("settings require exactly {derivation: object, delegation}");
  }
  if (!(DELEGATION_LEVELS as readonly unknown[]).includes(request.delegation)) invalid("delegation must be gated, restrained, or eager");
  return { derivation: parseDerivationConfig(request), delegation: request.delegation as DelegationLevel };
}
