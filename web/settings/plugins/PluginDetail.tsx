import { useTranslation } from "react-i18next";
import type { CapabilityPackage } from "../capabilities/capability-types.ts";
import type { PluginPackage, PluginRejection, PluginTools } from "./plugin-types.ts";
import { Group } from "@mantine/core";
import { Badge } from "@mantine/core";
import { Anchor } from "@mantine/core";
import { SettingsSelect } from "../select/SettingsSelect.tsx";
import { PrkSwitch } from "../../design-system/switch/PrkSwitch.tsx";
import InlineAlert from "../../design-system/inline-alert/InlineAlert.tsx";
import { ProviderPolicyAlert } from "../provider-policy/ProviderPolicyAlert.tsx";
import { DetailHeader } from "../list-page/DetailHeader.tsx";
import { Button } from "@mantine/core";
import { pluginLocations } from "./plugin-locations.ts";
import { PluginFailure } from "./PluginFailure.tsx";
import { PackageLoadSwitch } from "./PackageLoadSwitch.tsx";

/**
 * One installed Pi package: enable switch, location, the commands and providers it really registered, the tools it
 * provides (linking to the tools page), load/provider diagnostics, and uninstall at the bottom.
 * `failure` is this package's last rejected change; `tools` is `{groupId, count}` from the capability catalog.
 */
type PluginDetailProps = {
  pkg: PluginPackage; load: CapabilityPackage | undefined; busy: boolean; failure: PluginRejection | null; tools: PluginTools; onBack: (() => void) | null;
  onChange: (patch: { enabled: boolean } | { location: string }) => void; onLoadChange: (enabled: boolean) => void; onUninstall: () => void; onOpenTools?: (groupId: string) => void;
};

const SOURCE_KINDS = { local: "plugins.detail.local", npm: "plugins.detail.npm", git: "plugins.detail.git" } as const;

export function PluginDetail({ pkg, load, busy, failure, tools, onBack, onChange, onLoadChange, onUninstall, onOpenTools }: PluginDetailProps) {
  const { t } = useTranslation();
  const source = `${t(SOURCE_KINDS[pkg.sourceKind])} · ${pkg.sourceDisplay}`;
  return <div className="settings-detail plugin-detail" data-plugin-source={pkg.source} data-name={pkg.name} data-location={pkg.location} data-enabled={String(pkg.enabled)}
    data-command-count={pkg.commands.length} data-provider-count={pkg.providerIds.length}>
    <DetailHeader title={pkg.name} onBack={onBack} backAction="close-plugin" meta={<>{pkg.version ? <span data-plugin-version={pkg.version}>{pkg.version} · </span> : null}<span className="plugin-source-line" data-source-kind={pkg.sourceKind} title={pkg.source}>{source}</span></>}>
      <PrkSwitch data-action="plugin-enabled" checked={pkg.enabled} disabled={busy} aria-label={t("plugins.detail.enable", { name: pkg.name })} onChange={(event) => onChange({ enabled: event.currentTarget.checked })} />
    </DetailHeader>
    <div className="settings-detail-body">
      <Group gap="sm" align="center" className="plugin-field">
        <span className="plugin-field-label">{t("plugins.detail.location")}</span>
        <SettingsSelect className="plugin-location-select" data-action="plugin-location" size="xs" aria-label={t("plugins.detail.locationLabel", { name: pkg.name })} options={pluginLocations()} value={pkg.location} disabled={busy} onChange={(location) => onChange({ location })} />
      </Group>
      {load ? <Group gap="sm" align="center" className="plugin-field" data-load={String(load.load.enabled !== false)}>
        <span className="plugin-field-label">{t("plugins.detail.load")}</span>
        <PackageLoadSwitch pkg={load} disabled={busy} onChange={onLoadChange} />
        <span className="plugin-field-note">{t("plugins.detail.loadHint")}</span>
      </Group> : null}
      {tools.count ? <Group gap="sm" className="plugin-field" data-tool-count={tools.count}>
        <span className="plugin-field-label">{t("plugins.detail.tools")}</span>
        <span>{t("plugins.detail.toolCount", { count: tools.count })}</span>
        {onOpenTools ? <Anchor component="button" type="button" size="sm" data-action="plugin-open-tools" onClick={() => { if (tools.groupId) onOpenTools(tools.groupId); }}>{t("plugins.detail.viewTools")}</Anchor> : null}
      </Group> : null}
      {pkg.providerIds.length ? <Group gap={6} className="plugin-field">
        <span className="plugin-field-label">Provider</span>
        {pkg.providerIds.map((id) => <Badge key={id} data-provider-id={id} size="sm" variant="light" color="gray" tt="none">{id}</Badge>)}
      </Group> : null}
      {pkg.commands.length ? <section className="plugin-commands">
        <span className="plugin-field-label">{t("plugins.detail.commands")}</span>
        <ul>{pkg.commands.map((command) => <li key={command.name} data-command={command.name}><code>/{command.name}</code>{command.description ? <span>{command.description}</span> : null}</li>)}</ul>
      </section> : null}
      {pkg.error !== undefined ? <PluginFailure data-kind="plugin-error" failure={{ message: pkg.error, code: pkg.errorCode, details: pkg.errorDetails }} /> : null}
      {pkg.providerErrors.map((item, index) => <ProviderPolicyAlert key={`${item.providerId}-${item.operation}-${index}`} item={item} />)}
      {pkg.warnings?.map((message) => <InlineAlert key={message} color="yellow" size="sm" title={t("plugins.detail.warning")} data-kind="plugin-warning">{message}</InlineAlert>)}
      {failure ? <PluginFailure data-kind="plugin-change-error" failure={failure} /> : null}
      <section className="plugin-danger">
        <div><strong>{t("plugins.detail.uninstallTitle")}</strong><span>{t("plugins.detail.uninstallHint")}</span></div>
        <Button variant="outline" color="red" size="xs" data-action="plugin-uninstall" disabled={busy} onClick={onUninstall}>{t("plugins.detail.uninstall")}</Button>
      </section>
    </div>
  </div>;
}
