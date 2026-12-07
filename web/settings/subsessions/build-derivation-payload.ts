import type { DelegationPolicy } from "../../../src/gateway/wire/web-types.ts";
import { delegationPolicyOverrides } from "./delegation-policy-overrides.ts";
import type { DerivationDraft, RoleConfig } from "./subsession-types.ts";

/** Build the clean DerivationConfig object for POST /api/derivation from UI draft state and roles map. */
export function buildDerivationPayload(draft: DerivationDraft, roles: Record<string, RoleConfig>, builtinPolicies: Readonly<Record<string, DelegationPolicy>>) {
  const depth = Math.max(1, Math.min(10, Math.trunc(Number(draft.maxDepth) || 3)));
  const cleanRoles: Record<string, RoleConfig> = {};
  for (const [rawName, role] of Object.entries(roles || {})) {
    const name = rawName.trim();
    if (!name || !role || typeof role !== "object") continue;
    const entry: RoleConfig = {};
    if (typeof role.description === "string" && role.description.trim()) entry.description = role.description.trim();
    if (typeof role.model === "string" && role.model.trim()) entry.model = role.model.trim();
    if (typeof role.thinkingLevel === "string" && role.thinkingLevel.trim()) entry.thinkingLevel = role.thinkingLevel.trim();
    if (role.toolMode === "code" || role.toolMode === "direct") entry.toolMode = role.toolMode;
    if (typeof role.isolated === "boolean") entry.isolated = role.isolated;
    if (role.delegation) entry.delegation = role.delegation;
    if (typeof role.instructions === "string") entry.instructions = role.instructions;
    if (Array.isArray(role.spawns)) entry.spawns = role.spawns.filter((name) => typeof name === "string" && name.trim()).map((name) => name.trim());
    if (role.capabilities && typeof role.capabilities === "object") {
      const caps: Record<string, boolean> = {};
      for (const [id, enabled] of Object.entries(role.capabilities)) {
        if (typeof enabled === "boolean") caps[id] = enabled;
      }
      if (Object.keys(caps).length > 0) entry.capabilities = caps;
    }
    cleanRoles[name] = entry;
  }
  const delegationPolicies = Object.fromEntries(Object.entries(draft.delegationPolicies).flatMap(([id, policy]) => {
    const override = delegationPolicyOverrides(policy, Object.hasOwn(builtinPolicies, id) ? builtinPolicies[id] : undefined);
    return Object.keys(override).length ? [[id, override]] : [];
  }));
  return {
    defaultIsolated: Boolean(draft.defaultIsolated),
    maxDepth: depth,
    defaultInstructions: draft.defaultInstructions,
    roles: cleanRoles,
    ...(Object.keys(delegationPolicies).length ? { delegationPolicies } : {}),
    ...(draft.defaultToolMode ? { defaultToolMode: draft.defaultToolMode } : {}),
    ...(Object.keys(draft.defaultCapabilities).length ? { defaultCapabilities: draft.defaultCapabilities } : {}),
  };
}
