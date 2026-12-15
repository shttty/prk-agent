import { useTranslation } from "react-i18next";
import type { FormEvent, ReactNode } from "react";
import type { PluginList as PluginListData, PluginLocation, PluginRejection } from "./plugin-types.ts";
import { Button } from "@mantine/core";
import { Loader } from "@mantine/core";
import { Text } from "@mantine/core";
import { IconPlus } from "@tabler/icons-react";
import { ListRow } from "../list-page/ListRow.tsx";
import { LinkWait } from "../list-page/LinkWait.tsx";
import { useState } from "react";
import { Group } from "@mantine/core";
import { TextInput } from "@mantine/core";
import { SettingsSelect } from "../select/SettingsSelect.tsx";
import { DEFAULT_PLUGIN_LOCATION } from "./plugin-locations.ts";
import { PluginFailure } from "./PluginFailure.tsx";
import { pluginLocations } from "./plugin-locations.ts";


/** Install form folded open at the top of the plugin list: source, location, install. */
function PluginInstallForm({ busy, onInstall, onCancel }: { busy: boolean; onInstall: (source: string, location: PluginLocation) => void; onCancel: () => void }) {
  const { t } = useTranslation();
  const [source, setSource] = useState("");
  const [location, setLocation] = useState<PluginLocation>(DEFAULT_PLUGIN_LOCATION);
  const submit = (event: FormEvent) => { event.preventDefault(); onInstall(source.trim(), location); };
  return <form id="plugin-install-form" className="plugin-install" onSubmit={submit}>
    <TextInput id="plugin-source" size="xs" aria-label={t("plugins.list.source")} placeholder={t("plugins.list.placeholder")} value={source} onChange={(event) => setSource(event.currentTarget.value)} disabled={busy} autoFocus />
    <Group gap="xs" wrap="nowrap">
      <SettingsSelect id="plugin-install-location" size="xs" aria-label={t("plugins.list.location")} options={pluginLocations()} value={location} disabled={busy} onChange={(next) => setLocation(next === "host" ? "host" : "gateway")} />
      <Button variant="default" size="xs" disabled={busy} onClick={onCancel}>{t("plugins.list.cancel")}</Button>
      <Button id="plugin-install" type="submit" size="xs" loading={busy} disabled={busy || !source.trim()}>{t("plugins.list.install")}</Button>
    </Group>
  </form>;
}

const placeLabel = (location: string) => pluginLocations().find((item) => item.value === location)?.label ?? location;

/** Plugin column: 安装插件 (folds the form open), one row per package with version · location · state, the total. */
type PluginListProps = {
  data: PluginListData | null; unloaded: ReadonlySet<string>; busy: boolean; waiting: boolean; active: string | undefined; mobile: boolean; installing: boolean; setInstalling: (installing: boolean) => void;
  onInstall: (source: string, location: PluginLocation) => void; formFailure: PluginRejection | null; restartNotice: ReactNode; onChoose: (source: string) => void;
};

export function PluginList({ data, unloaded, busy, waiting, active, mobile, installing, setInstalling, onInstall, formFailure, restartNotice, onChoose }: PluginListProps) {
  const { t } = useTranslation();
  const packages = data?.packages ?? [];
  return <section className="settings-list plugin-list">
    <div className="settings-list-top">
      {installing ? <PluginInstallForm busy={busy} onInstall={onInstall} onCancel={() => setInstalling(false)} />
        : <Button id="plugin-install-open" variant="subtle" color="gray" size="xs" leftSection={<IconPlus size={14} />} onClick={() => setInstalling(true)}>{t("plugins.list.open")}</Button>}
    </div>
    {formFailure ? <div className="plugin-list-notice"><PluginFailure id="plugin-error" failure={formFailure} /></div> : null}
    {restartNotice ? <div className="plugin-list-notice">{restartNotice}</div> : null}
    <div className="settings-list-scroll" id="plugin-sources" role="listbox" aria-label={t("plugins.list.label")} data-count={data?.packages.length}>
      {!data && busy ? <Loader size="sm" color="gray" /> : null}
      {!data && waiting ? <LinkWait /> : null}
      {data && !packages.length ? <Text id="plugins-empty" c="dimmed" size="sm" px="xs">{t("plugins.list.empty")}</Text> : null}
      {packages.map((pkg) => <ListRow key={pkg.source} data-plugin-source={pkg.source} data-name={pkg.name} data-enabled={String(pkg.enabled)} data-location={pkg.location}
        selected={!mobile && active === pkg.source} onChoose={() => onChoose(pkg.source)} name={pkg.name}
        meta={[pkg.version, placeLabel(pkg.location), pkg.enabled ? t("plugins.list.enabled") : t("plugins.list.disabled"), pkg.enabled && unloaded.has(pkg.source) ? t("plugins.list.unloaded") : ""].filter(Boolean).join(" · ")} />)}
    </div>
    {data ? <div className="settings-list-foot">{t("plugins.list.total", { count: packages.length })}</div> : null}
  </section>;
}
