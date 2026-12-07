import type { DelegationLevel, DelegationPolicy } from "../../../config/session/delegation-levels.ts";

export function delegationPolicy(level: DelegationLevel, policies: Readonly<Record<string, DelegationPolicy>>): string | undefined {
  const policy = Object.hasOwn(policies, level) ? policies[level] : undefined;
  return policy && `Delegation policy: ${level}. ${policy.prompt}`;
}
