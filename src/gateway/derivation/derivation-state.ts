import type { createDerivedSessionSchemas } from "../../plugins/sessions/create-derived-session-schemas.ts";
import type { ResolvedDerivationConfig } from "../../config/derivation/derivation-types.ts";
import type { createSessionDerivation } from "../../sessions/derivation/assemble-derivation.ts";

export interface DerivationState {
  derivationSchemas: ReturnType<typeof createDerivedSessionSchemas>;
  derivationConfig: ResolvedDerivationConfig;
  derivation: ReturnType<typeof createSessionDerivation>;
}
