import type { HostContext } from "../host/host-state.ts";
import type { SpawnableRole } from "../../plugins/sessions/session-types.ts";
import { resolveDelegationLevel } from "../../config/session/resolve-delegation-level.ts";
import { readNativeSessionState } from "../../sessions/history/read-native-session-state.ts";
import { readDerivedSession } from "../../sessions/derivation/read-derived-session.ts";

export function readSpawnableRoles(ctx: HostContext, sessionId: string): SpawnableRole[] {
  const { roles, delegationPolicies } = ctx.derivation.derivationConfig;
  const entry = ctx.methods.storedSession(sessionId);
  const caller = readDerivedSession(entry.manager, ctx.derivation.derivationSchemas);
  const role = caller?.role === undefined ? undefined : roles[caller.role];
  const defaultDelegation = ctx.methods.isMainSession(sessionId) ? ctx.host.config.main.delegation : ctx.host.config.session.delegation;
  const delegation = caller?.owner ? role?.delegation : ctx.host.collection.get(sessionId)?.delegation
    ?? resolveDelegationLevel(readNativeSessionState(entry.manager, ctx.host.config.limits).delegation, defaultDelegation, delegationPolicies);
  const policySpawns = delegation === undefined ? undefined : delegationPolicies[delegation]?.spawns;
  const roleSpawns = role?.spawns;
  return Object.entries(roles)
    .filter(([name]) => (roleSpawns === undefined || roleSpawns.includes(name)) && (policySpawns === undefined || policySpawns.includes(name)))
    .sort(([left], [right]) => left < right ? -1 : left > right ? 1 : 0)
    .map(([name, { description }]) => ({ name, ...(description === undefined ? {} : { description }) }));
}
