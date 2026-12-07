import type { RoleConfig } from "./subsession-types.ts";

/** One muted line of what a role sets itself; everything it leaves out follows the parent session or the defaults. */
export function roleSummary(role: RoleConfig): string {
  const capabilities = Object.keys(role.capabilities || {}).length;
  const parts = [
    role.model ? `${role.model}${role.thinkingLevel ? ` · ${role.thinkingLevel}` : ""}` : role.thinkingLevel ? `思考 ${role.thinkingLevel}` : "",
    role.toolMode ?? "",
    role.isolated === true ? "worktree 隔离" : role.isolated === false ? "不隔离" : "",
    role.delegation ? `委派 ${role.delegation}` : "",
    role.spawns ? (role.spawns.length ? `可派生 ${role.spawns.join(", ")}` : "不派生") : "",
    capabilities ? `覆写 ${capabilities} 项` : "",
  ].filter(Boolean);
  return parts.length ? parts.join(" · ") : "全部跟随默认";
}
