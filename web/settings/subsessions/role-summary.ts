import { t } from "../../i18n/assemble-i18n.ts";
import type { RoleConfig } from "./subsession-types.ts";

/** One muted line of what a role sets itself; everything it leaves out follows the parent session or the defaults. */
export function roleSummary(role: RoleConfig): string {
  const capabilities = Object.keys(role.capabilities || {}).length;
  const parts = [
    role.model ? `${role.model}${role.thinkingLevel ? ` · ${role.thinkingLevel}` : ""}` : role.thinkingLevel ? t("subsessions.summary.thinking", { thinkingLevel: role.thinkingLevel }) : "",
    role.toolMode ?? "",
    role.isolated === true ? t("subsessions.summary.isolated") : role.isolated === false ? t("subsessions.summary.shared") : "",
    role.delegation ? t("subsessions.summary.delegation", { delegation: role.delegation }) : "",
    role.spawns ? (role.spawns.length ? t("subsessions.summary.spawns", { roles: role.spawns.join(", ") }) : t("subsessions.summary.none")) : "",
    capabilities ? t("subsessions.summary.overrides", { count: capabilities }) : "",
  ].filter(Boolean);
  return parts.length ? parts.join(" · ") : t("subsessions.summary.defaults");
}
