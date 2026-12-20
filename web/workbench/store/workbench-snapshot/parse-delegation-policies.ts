import type { DelegationPolicy } from "../../../../src/gateway/wire/web-types.ts";
import { isRecord } from "../../payloads/is-record.ts";

/** Reject a malformed table as a whole: a partial replacement would look like policies had been removed. */
export function parseDelegationPolicies(value: unknown): Readonly<Record<string, DelegationPolicy>> | null {
  if (!isRecord(value)) return null;
  const policies: [string, DelegationPolicy][] = [];
  for (const [id, policy] of Object.entries(value)) {
    if (!id.trim() || !isRecord(policy) || Object.keys(policy).some((key) => key !== "scope" && key !== "prompt" && key !== "description" && key !== "spawns")) return null;
    const { scope, prompt, description, spawns } = policy;
    if (scope !== "main" && scope !== "session") return null;
    if (typeof prompt !== "string" || !prompt.trim()) return null;
    if (description !== undefined && typeof description !== "string") return null;
    if (spawns !== undefined && (!Array.isArray(spawns) || !spawns.every((role): role is string => typeof role === "string"))) return null;
    policies.push([id, { scope, prompt, ...(description === undefined ? {} : { description }), ...(spawns === undefined ? {} : { spawns }) }]);
  }
  return Object.fromEntries(policies);
}
