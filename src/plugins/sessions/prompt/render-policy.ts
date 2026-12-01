import type { DelegationLevel } from "../../../config/session/delegation-levels.ts";

const LEVEL_POLICY: Record<DelegationLevel, string> = {
    gated: "Delegate only on an explicit request from the user, an applicable AGENTS.md or a skill.",
    restrained: "Scope inline first. Delegate when at least two independent slices each need more than a handful of calls, or when the read set would flood context. Use a research child after inline scoping reveals an unmapped subsystem.",
    eager: "Delegate substantial independent work once the design settles. For unmapped code, use read-only research children while you continue non-overlapping work.",
};

export function delegationPolicy(level: DelegationLevel): string {
  return `Delegation policy: ${level}. ${LEVEL_POLICY[level]}`;
}
