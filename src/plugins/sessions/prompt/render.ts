import { delegationPolicy } from "./render-policy.ts";
import { renderRoles } from "./render-roles.ts";
import type { DelegationLevel } from "../../../config/session/delegation-levels.ts";
import type { SessionIdentity, SpawnableRole } from "../session-types.ts";

export function renderSessions(identity: SessionIdentity | undefined, delegation: DelegationLevel, callable: readonly string[], roles?: readonly SpawnableRole[]): string {
  return [
    ...(callable.includes("session_spawn") ? [
      "Use sessionId for session operations; sessionName is a display label.",
      "Waiting on children: end the turn. Inbox results and abnormal run notices wake idle sessions. On a run failure, steer, retry or destroy the unfinished child.",
      "If a child should become independent, ask the user to promote it. Only the user can promote a child.",
      "Control extends to your descendants. Main sessions can control any session.",
    ] : []),
    ...(callable.includes("session_spawn") && roles ? [renderRoles(roles)] : []),
    ...(identity ? [`Child session at depth ${identity.depth}; parent: ${JSON.stringify(identity.parentLabel)}.`] : []),
    ...(identity?.isolated ? [`Keep file and Git writes in the isolated worktree ${JSON.stringify(identity.cwd)}; treat the parent checkout ${JSON.stringify(identity.repoRoot)} as read-only. session_result delivers a binary patch.`] : []),
    ...(callable.includes("session_spawn") && (roles === undefined || roles.length > 0) && (!identity || identity.delegation !== undefined) ? [delegationPolicy(identity ? identity.delegation! : delegation)] : []),
  ].join("\n");
}
