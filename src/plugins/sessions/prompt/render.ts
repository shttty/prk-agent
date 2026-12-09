import { delegationPolicy } from "./render-policy.ts";
import { renderRoles } from "./render-roles.ts";
import { DEFAULT_DELEGATION_POLICIES, type DelegationLevel, type DelegationPolicy } from "../../../config/session/delegation-levels.ts";
import type { SessionIdentity, SpawnableRole } from "../session-types.ts";

export function renderSessions(identity: SessionIdentity | undefined, delegation: DelegationLevel, callable: readonly string[], roles?: readonly SpawnableRole[], policies: Readonly<Record<string, DelegationPolicy>> = DEFAULT_DELEGATION_POLICIES): string {
  const spawn = callable.includes("session_spawn");
  const canDelegate = spawn && roles?.length !== 0;
  const level = identity ? identity.delegation : delegation;
  const policy = canDelegate && level !== undefined ? delegationPolicy(level, policies) : undefined;
  const observation = [
    ...(callable.includes("session_subscribe") ? ["use session_subscribe to receive controlled-session state changes without polling"] : []),
    ...(callable.includes("session_read_tool") ? ["use session_read_tool to inspect tool arguments and results"] : []),
  ];
  return [
    ...(spawn ? [
      "Use sessionId for session operations; sessionName is a display label.",
      "Waiting on children: end the turn. Inbox results and abnormal run notices wake idle sessions. On a run failure, steer, retry or destroy the unfinished child with session_manage(action=\"destroy\", sessionId=...).",
      "If a child should become independent, ask the user to promote it. Only the user can promote a child.",
      "Control extends to your descendants. Main sessions can control any session.",
    ] : []),
    ...(canDelegate ? [
      "Keep top-level planning yourself: define slices and shared contracts before spawning.",
      "Batch independent slices in one session_spawn call; sequence only real dependencies.",
      "While children work, do not poll progress, duplicate their work, or edit their files.",
    ] : []),
    ...(spawn && roles ? [renderRoles(roles)] : []),
    ...(callable.includes("session_send") ? [
      "When missing context affects a decision, ask the sibling, peer, or parent who owns it via session_send before searching the repo.",
      "Answer peer questions from what you already know. If you don't know, say so without researching for the reply.",
      "If the answer still leaves a gap, investigate it yourself.",
    ] : []),
    ...(observation.length > 0 ? [`For session observation, ${observation.join("; ")}.`] : []),
    ...(identity ? [`Child session at depth ${identity.depth}; parent: ${JSON.stringify(identity.parentLabel)}.`] : []),
    ...(identity?.isolated ? [`Keep file and Git writes in the isolated worktree ${JSON.stringify(identity.cwd)}; treat the parent checkout ${JSON.stringify(identity.repoRoot)} as read-only. session_result delivers a binary patch.`] : []),
    ...(policy ? [policy] : []),
  ].join("\n");
}
