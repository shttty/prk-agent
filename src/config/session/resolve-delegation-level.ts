import type { DelegationLevel, DelegationPolicy } from "./delegation-levels.ts";

export function resolveDelegationLevel(saved: DelegationLevel | undefined, global: DelegationLevel, policies: Readonly<Record<string, DelegationPolicy>>): DelegationLevel {
  return saved !== undefined && Object.hasOwn(policies, saved) ? saved : global;
}
