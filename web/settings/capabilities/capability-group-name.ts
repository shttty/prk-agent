import { hasResourceKey } from "../../i18n/has-resource-key.ts";
import capabilitiesText from "../../i18n/locales/zh-CN/capabilities.ts";
import { t } from "../../i18n/assemble-i18n.ts";
import type { CapabilityGroup } from "./capability-types.ts";

export function capabilityGroupName({ id, name, location, path, machine, local }: CapabilityGroup): string {
  if (id === "group:tools:local" && location === "target") return t("capabilities.group.native");
  if (hasResourceKey(capabilitiesText.builtinGroup, id)) return t(`capabilities.builtinGroup.${id}`, { nsSeparator: false });
  if (path && machine && id.startsWith("group:skills:dir:")) {
    return local ? t("capabilities.group.localDirectory", { path }) : t("capabilities.group.directory", { path, machine });
  }
  return name;
}
