import { object } from "../../gateway/wire/is-record.ts";
import { DEFAULT_DELEGATION_POLICIES, type DelegationPolicy } from "../session/delegation-levels.ts";
import { invalid } from "./reject-invalid-config.ts";

export function parseDelegationPolicies(value: unknown): Readonly<Record<string, DelegationPolicy>> {
  const policies = Object.assign(Object.create(null), DEFAULT_DELEGATION_POLICIES) as Record<string, DelegationPolicy>;
  if (value !== undefined) {
    if (!object(value)) invalid("delegationPolicies must be an object");
    for (const [id, entry] of Object.entries(value)) {
      if (!id.trim()) invalid("delegationPolicies IDs must not be empty");
      const field = `delegationPolicies.${id}`;
      if (!object(entry)) invalid(`${field} must be an object`);
      if (Object.keys(entry).some((key) => key !== "description" && key !== "prompt" && key !== "spawns")) invalid(`${field} contains an unsupported field`);
      const prior = policies[id];
      const prompt = entry.prompt === undefined ? prior?.prompt : entry.prompt;
      if (typeof prompt !== "string" || !prompt.trim()) invalid(`${field}.prompt must be a non-empty string`);
      if (entry.description !== undefined && typeof entry.description !== "string") invalid(`${field}.description must be a string`);
      if (entry.spawns !== undefined && (!Array.isArray(entry.spawns) || entry.spawns.some((name) => typeof name !== "string"))) invalid(`${field}.spawns must be a list of role names`);
      policies[id] = Object.freeze({ ...prior, prompt,
        ...(entry.description === undefined ? {} : { description: entry.description }),
        ...(entry.spawns === undefined ? {} : { spawns: Object.freeze([...entry.spawns as string[]]) }),
      });
    }
  }
  return Object.freeze(policies);
}
