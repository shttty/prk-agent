import type { DelegationPolicy } from "../../../src/gateway/wire/web-types.ts";

/** Persist only overrides of the factory fields, so a restored policy inherits future factory changes. */
export function delegationPolicyOverrides(policy: DelegationPolicy, builtin: DelegationPolicy | undefined): Partial<DelegationPolicy> {
  if (!builtin) return policy;
  const { description, prompt, spawns } = policy;
  const sameSpawns = spawns === builtin.spawns || (spawns && builtin.spawns && spawns.length === builtin.spawns.length && spawns.every((role, index) => role === builtin.spawns?.[index]));
  return {
    ...(description !== undefined && description !== builtin.description ? { description } : {}),
    ...(prompt !== builtin.prompt ? { prompt } : {}),
    ...(!sameSpawns && spawns !== undefined ? { spawns } : {}),
  };
}
