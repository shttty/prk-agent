import type { DelegationLevel, DelegationSettings } from "./delegation-levels.ts";

export function resolveDelegationLevel(saved: DelegationLevel | undefined, { delegation, delegationPolicies, scope }: DelegationSettings): DelegationLevel {
  return saved !== undefined && delegationPolicies[saved]?.scope === scope ? saved : delegation;
}
