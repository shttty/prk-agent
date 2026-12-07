import type { HostContext } from "../host/host-state.ts";
import { DEFAULT_DERIVATION_ROLES, DEFAULT_DERIVED_INSTRUCTIONS, DEFAULT_MAX_DERIVATION_DEPTH, type DerivationSettings } from "../../config/derivation/derivation-types.ts";
import { DEFAULT_SESSION_OPTIONS } from "../../config/session/session-options.ts";

export function derivationGet(ctx: HostContext): DerivationSettings {
  return {
    derivation: ctx.derivation.derivationConfig,
    delegation: ctx.host.config.session.delegation,
    defaults: {
      delegation: DEFAULT_SESSION_OPTIONS.delegation,
      defaultToolMode: ctx.host.config.session.workerTools,
      defaultIsolated: false,
      maxDepth: DEFAULT_MAX_DERIVATION_DEPTH,
      defaultInstructions: DEFAULT_DERIVED_INSTRUCTIONS,
      roles: DEFAULT_DERIVATION_ROLES,
    },
  };
}
