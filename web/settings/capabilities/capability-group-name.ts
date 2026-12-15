import { t } from "../../i18n/assemble-i18n.ts";
import type { CapabilityGroup } from "./capability-types.ts";

export function capabilityGroupName({ id, name, location, path, machine, local }: CapabilityGroup): string {
  switch (id) {
    case "group:tools:kernel": return t("capabilities.group.kernel");
    case "group:tools:local": return location === "target" ? t("capabilities.group.native") : t("capabilities.group.local");
    case "group:tools:library": return t("capabilities.catalog.tools");
    case "group:skills:shared": return t("capabilities.catalog.skills");
    case "group:skills:global": return t("capabilities.group.global");
  }
  if (path && machine && id.startsWith("group:skills:dir:")) {
    return local ? t("capabilities.group.localDirectory", { path }) : t("capabilities.group.directory", { path, machine });
  }
  return name;
}
