import type { SessionHostSnapshot } from "../../../src/gateway/wire/web-types.ts";
import { DELEGATION_LEVELS } from "../delegation/delegation-constants.ts";

/** The session's delegation level from its snapshot (the one source of light settings); null hides the control. */
export function delegationLevel(snapshot: Pick<SessionHostSnapshot, "delegation"> | null | undefined) {
  const level = snapshot?.delegation;
  return level !== undefined && DELEGATION_LEVELS.includes(level) ? level : null;
}
