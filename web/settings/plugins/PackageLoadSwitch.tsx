import { useTranslation } from "react-i18next";
import type { CapabilityPackage } from "../capabilities/capability-types.ts";
import { Tooltip } from "@mantine/core";
import { PrkSwitch } from "../../design-system/switch/PrkSwitch.tsx";

type PackageLoadSwitchProps = { pkg: CapabilityPackage; checked?: boolean; disabled?: boolean; onChange: (enabled: boolean) => void };

/** 加载: off keeps the whole package (tools, hooks, commands, skills) out of the sessions this layer covers. A package that owns Gateway providers stays on. */
export function PackageLoadSwitch({ pkg, checked = pkg.load.enabled !== false, disabled = false, onChange }: PackageLoadSwitchProps) {
  const { t } = useTranslation();
  const provider = pkg.providerIds.length > 0;
  return <Tooltip label={t("plugins.load.notice", { providers: pkg.providerIds.join(t("plugins.load.separator")) })} disabled={!provider}>
    <span><PrkSwitch data-action="package-load" data-package={pkg.source} aria-label={t("plugins.load.label", { name: pkg.name })} checked={checked || provider} disabled={disabled || provider} onChange={(event) => onChange(event.currentTarget.checked)} /></span>
  </Tooltip>;
}
