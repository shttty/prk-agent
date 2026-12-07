import type { SessionHostSnapshot } from "../../../src/gateway/wire/web-types.ts";

/** The session's delegation level from its snapshot (the one source of light settings); null hides the control. */
export function delegationLevel(snapshot: Pick<SessionHostSnapshot, "delegation"> | null | undefined) {
  const level = snapshot?.delegation;
  return typeof level === "string" && level.trim() ? level : null;
}
