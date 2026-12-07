import { DEFAULT_DERIVATION_ROLE } from "../../../config/derivation/derivation-types.ts";
import type { SpawnableRole } from "../session-types.ts";

export function renderRoles(roles: readonly SpawnableRole[]): string {
  if (roles.length === 0) return "Your role or delegation policy has no spawnable roles; handle the task directly.";
  const fallback = roles.some(({ name }) => name === DEFAULT_DERIVATION_ROLE) ? `Omit role for ${DEFAULT_DERIVATION_ROLE}.` : "Pass an explicit role.";
  return [
    "Roles for session_spawn:",
    ...roles.map(({ name, description }) => description ? `${name}: ${description}` : name),
    fallback,
  ].join("\n");
}
