import type { HostContext } from "../host/host-state.ts";
import type { StoredSession } from "../../sessions/history/history-types.ts";
import { readDerivedSession } from "../../sessions/derivation/read-derived-session.ts";

export function isUserSession(ctx: HostContext, entry: StoredSession): boolean {
  const derived = readDerivedSession(entry.manager, ctx.derivation.derivationSchemas);
  return derived === undefined || derived.lifecycle === "user" && derived.owner === null;
}
