import { useTranslation } from "react-i18next";
import type { PageActions } from "../../shell/page/page-types.ts";
import type { PluginCatalog, PluginList as PluginListData, PluginLocation, PluginPackage, PluginRejection, PluginTools } from "./plugin-types.ts";
import { toFailure } from "../../shell/page/to-failure.ts";
import { useState } from "react";
import { useRef } from "react";
import { useCallback, useEffect } from "react";
import { Stack } from "@mantine/core";
import { Group } from "@mantine/core";
import { Button } from "@mantine/core";
import { Modal } from "../../design-system/overlay/Modal.tsx";
import { Text } from "@mantine/core";
import { SplitPage } from "../list-page/SplitPage.tsx";
import { PluginList } from "./PluginList.tsx";
import { PluginDetail } from "./PluginDetail.tsx";
import { PluginFailure } from "./PluginFailure.tsx";
import { GatewayRestartNotice } from "./GatewayRestartNotice.tsx";
import { isConnectionFailure } from "../../workbench/store/requests/is-connection-failure.js";
import { useRelink } from "../list-page/use-relink.ts";
import "./plugins.css";

/** Tool groups a plugin package provides in the capability catalog: `group:tools:package:<name>` and its remote twins. */
function pluginToolGroups(catalog: PluginCatalog | null, name: string): PluginTools {
  const groups = (catalog?.groups ?? []).filter((group) => group.kind === "tool" && group.id.endsWith(`:${name}`) && (group.id.includes(":package:") || group.id.includes(":remote:")));
  const ids = new Set(groups.map((group) => group.id));
  return { groupId: groups[0]?.id, count: (catalog?.entries ?? []).filter((entry) => entry.kind === "tool" && ids.has(entry.group)).length };
}

/** The one plugin list (`/api/plugins`, docs/wire/plugin-config.md#pi-packages): Pi packages from npm or a Gateway
 * directory, each enabled or not and placed on the session host or the Gateway. Saved changes apply to new, woken or
 * reloaded sessions; provider-owner changes apply after a Gateway restart (`restartRequired`, shown even with an empty
 * list). A rejected change shows on its package; the list keeps the Gateway's last answer. Tool counts come from the
 * capability catalog (`/api/capabilities`). */
type PluginsPanelProps = { actions: PageActions; gatewayRestartUnit: string | null | undefined; mobile: boolean; onOpenTools: (provider: string) => void };

type PluginView = { data: PluginListData | null; catalog: PluginCatalog | null };
let lastPlugins: PluginView | null = null;

export default function PluginsPanel({ actions, gatewayRestartUnit, mobile, onOpenTools }: PluginsPanelProps) {
  const { t } = useTranslation();
  const [{ data, catalog }, setView] = useState<PluginView>(() => lastPlugins ?? { data: null, catalog: null });
  const applyView = useCallback((view: PluginView) => { lastPlugins = view; setView(view); }, []);
  const [busy, setBusy] = useState(true);
  const [failure, setFailure] = useState<PluginRejection | null>(null);
  const [removal, setRemoval] = useState<PluginPackage | null>(null);
  const [installing, setInstalling] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useRelink(() => setAttempt((value) => value + 1), waiting);
  const generation = useRef(0);
  useEffect(() => {
    const current = ++generation.current;
    setBusy(true); setFailure(null);
    Promise.all([
      actions.api.get<PluginListData>("/plugins"),
      actions.api.get<{ catalog: PluginCatalog }>("/capabilities").catch(() => null),
    ]).then(([data, capabilities]) => {
      if (current === generation.current) {
        applyView({ data, catalog: capabilities?.catalog ?? lastPlugins?.catalog ?? null });
        setWaiting(false);
      }
    }).catch((cause: unknown) => {
      if (current !== generation.current) return;
      if (isConnectionFailure(cause)) setWaiting(true);
      else setFailure({ source: null, ...toFailure(cause) });
    }).finally(() => { if (current === generation.current) setBusy(false); });
    return () => { generation.current = current + 1; };
  }, [actions, applyView, attempt]);

  const mutate = async (failureSource: string | null, path: string, payload: object, after?: () => void) => {
    const current = generation.current;
    setBusy(true); setFailure(null);
    try {
      const result = await actions.api.post<PluginListData>(path, payload);
      if (current !== generation.current) return;
      applyView({ data: result, catalog }); after?.();
    } catch (cause) {
      if (current === generation.current && !isConnectionFailure(cause)) setFailure({ source: failureSource, ...toFailure(cause) });
    } finally { if (current === generation.current) setBusy(false); }
  };
  const changeLoad = async (source: string, id: string, enabled: boolean) => {
    const current = generation.current;
    setBusy(true); setFailure(null);
    try {
      const result = await actions.api.post<{ catalog: PluginCatalog }>("/capabilities", { changes: [{ id, enabled }] });
      if (current === generation.current) applyView({ data, catalog: result.catalog });
    } catch (cause) {
      if (current === generation.current && !isConnectionFailure(cause)) setFailure({ source, ...toFailure(cause) });
    } finally { if (current === generation.current) setBusy(false); }
  };
  const install = (source: string, location: PluginLocation) => void mutate(null, "/plugins/install", { source, location }, () => setInstalling(false));
  const uninstall = () => { if (removal) void mutate(removal.source, "/plugins/uninstall", { source: removal.source, confirm: true }, () => { setRemoval(null); setSheetOpen(false); }); };
  const packages = data?.packages ?? [];
  const active = packages.find((pkg) => pkg.source === selected) ?? packages[0];
  const choose = (source: string) => { setSelected(source); if (mobile) setSheetOpen(true); };
  const removalFailure = removal && failure?.source === removal.source ? failure : null;
  const loads = new Map((catalog?.packages ?? []).map((entry) => [entry.source, entry]));
  const detail = (back: (() => void) | null) => active ? <PluginDetail key={active.source} pkg={active} load={loads.get(active.source)} busy={busy} onBack={back}
    failure={!removal && failure?.source === active.source ? failure : null} tools={pluginToolGroups(catalog, active.name)} onOpenTools={onOpenTools}
    onChange={(patch: object) => void mutate(active.source, "/plugins/change", { source: active.source, ...patch })}
    onLoadChange={(enabled) => { const load = loads.get(active.source); if (load) void changeLoad(active.source, load.load.id, enabled); }}
    onUninstall={() => { setFailure(null); setRemoval(active); }} /> : null;

  return <>
    <SplitPage id="plugins-manager" mobile={mobile} aria-busy={busy} sheetOpen={sheetOpen} onCloseSheet={() => setSheetOpen(false)} sheetId="plugin-sheet" backAction="close-plugin" detail={detail}
      list={<PluginList data={data} unloaded={new Set([...loads.values()].filter((entry) => entry.load.enabled === false).map((entry) => entry.source))} busy={busy} waiting={waiting} active={active?.source} mobile={mobile} installing={installing} setInstalling={setInstalling} onInstall={install} onChoose={choose}
        formFailure={failure && failure.source === null ? failure : null} restartNotice={data?.restartRequired ? <GatewayRestartNotice unit={gatewayRestartUnit} api={actions.api} /> : null} />} />
    <Modal id="plugin-uninstall-dialog" opened={Boolean(removal)} onClose={() => { if (!busy) setRemoval(null); }} title={t("plugins.removal.title")} centered size="sm">
      <Stack gap="md">
        <Text size="sm" className="plugin-uninstall-name">{removal?.name}<br /><code>{removal?.source}</code></Text>
        {removalFailure ? <PluginFailure failure={removalFailure} /> : null}
        <Group justify="flex-end">
          <Button id="plugin-cancel-uninstall" variant="default" disabled={busy} onClick={() => setRemoval(null)}>{t("plugins.removal.cancel")}</Button>
          <Button id="plugin-confirm-uninstall" color="red" loading={busy} onClick={uninstall}>{t("plugins.removal.confirm")}</Button>
        </Group>
      </Stack>
    </Modal>
  </>;
}
