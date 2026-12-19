import { useTranslation } from "react-i18next";
import type { LayoutCodeContext } from "../../shell/layout/layout-types.ts";
import type { PageActions, WorkbenchState } from "../../shell/page/page-types.ts";
import { Fragment, memo, useCallback, useEffect, useRef, useState } from "react";
import { ActionIcon } from "@mantine/core";
import { Modal } from "../../design-system/overlay/Modal.tsx";
import { IconChevronLeft, IconChevronRight } from "@tabler/icons-react";
import Crossfade from "../../design-system/crossfade/Crossfade.tsx";
import { TargetManagement } from "../../instances/list/TargetManagement.jsx";
import { ArchiveDialog } from "../../sessions/archive/ArchiveDialog.jsx";
import { useWorkbench } from "../../workbench/subscription/use-workbench.js";
import ArtifactsPanel from "../artifacts/ArtifactsPanel.tsx";
import CapabilitiesPanel from "../capabilities/CapabilitiesPanel.tsx";
import { EntriesSettings } from "../entries/EntriesSettings.tsx";
import MainSpaceSettings from "../main-space/MainSpaceSettings.tsx";
import MemoryDialog from "../memory/MemoryDialog.tsx";
import PluginsPanel from "../plugins/PluginsPanel.tsx";
import ProviderAuthSettings from "../provider-auth/ProviderAuthSettings.tsx";
import SoulSettings from "../soul/SoulSettings.tsx";
import SubsessionSettings from "../subsessions/SubsessionSettings.tsx";
import { AppearanceSettings } from "./AppearanceSettings.tsx";
import { GeneralSettings } from "./GeneralSettings.tsx";
import { resolveSettingsSection } from "./resolve-settings-section.ts";
import { SettingsEscapeHold } from "./settings-escape-context.ts";
import { sections } from "./settings-sections.ts";
import { SystemSettings } from "./SystemSettings.tsx";
import "./settings-dialog.css";

// Desktop: flat first-level navigation | page. Phone: the full-screen list folds into an icon rail as the page slides
// in over it (transform/opacity only); a tap on the rail's empty part goes back. Page switches cross-fade (Crossfade).
type SettingsDialogProps = {
  opened: boolean; onClose: () => void; fullScreen: boolean; initialSection: string | null; actions: PageActions; onReset: () => void; layoutContext: () => LayoutCodeContext;
};

function SettingsDialog({ opened, onClose, fullScreen, initialSection, actions, onReset, layoutContext }: SettingsDialogProps) {
  const { t } = useTranslation();
  const gatewayRestartUnit = useWorkbench((state: WorkbenchState) => state.gatewayRestartUnit);
  const authEnabled = useWorkbench((state: WorkbenchState) => state.authEnabled);
  const [section, setSection] = useState<string | null>(null);
  // Phone: the last page stays rendered under the list so leaving it slides out instead of vanishing.
  const [shown, setShown] = useState<string | null>(null);
  const [openKey, setOpenKey] = useState("");
  const [targetAddSerial, setTargetAddSerial] = useState(0);
  const nextOpenKey = opened ? `${initialSection ?? ""}:${fullScreen}` : "";
  if (nextOpenKey !== openKey) {
    setOpenKey(nextOpenKey);
    if (opened) {
      const resolved = resolveSettingsSection(initialSection, fullScreen);
      setSection(resolved.section); setShown(resolved.section);
      setTargetAddSerial((value) => (resolved.addTarget ? value + 1 : 0));
    }
  }
  const open = (id: string) => { setTargetAddSerial(0); setSection(id); setShown(id); };
  const [escapeHoldCount, setEscapeHoldCount] = useState(0);
  const holdEscape = useCallback((held: boolean) => {
    setEscapeHoldCount((count) => Math.max(0, count + (held ? 1 : -1)));
  }, []);
  // A plugin's 在工具页查看 opens the tools page on that plugin's source.
  const [toolsFocus, setToolsFocus] = useState<string | null>(null);
  const openTools = (provider: string) => { setToolsFocus(provider); open("tools"); };
  const page = shown;
  const title = sections.find((entry) => entry.id === page)?.label;
  const mode = fullScreen ? (section ? "content" : "list") : "desktop";
  // Phone: entering a page from the list only slides it in; switching pages from the rail cross-fades.
  const wasContent = useRef(false);
  useEffect(() => { wasContent.current = mode === "content"; });
  return <Modal id="settings-dialog" className="pi-settings" opened={opened} onClose={onClose} onBack={section ? () => setSection(null) : onClose} closeOnEscape={escapeHoldCount === 0} centered fullScreen={fullScreen} size="min(1100px, 94vw)" closeButtonProps={{ id: "close-settings", "aria-label": t("settings.dialog.close") }}
    title={<span className="pi-settings-titlebar" data-mode={mode}>
      <ActionIcon id="settings-back" className="pi-settings-back" variant="subtle" color="gray" aria-label={t("settings.dialog.back")} tabIndex={mode === "content" ? 0 : -1} onClick={() => setSection(null)}><IconChevronLeft size={18} /></ActionIcon>
      <span className="pi-settings-title-root">{t("settings.dialog.title")}</span><span className="pi-settings-title-page">{title && t(title)}</span>
    </span>}>
    <SettingsEscapeHold value={holdEscape}><div className="pi-settings-shell" data-mode={mode}>
      <nav id="settings-navigation" className="pi-settings-nav" aria-label={t("settings.dialog.navigation")} onClick={(event) => { if (mode === "content" && !(event.target instanceof Element && event.target.closest("button"))) setSection(null); }}>
        {sections.map(({ id, label, Icon, hook, dividerBefore }) => <Fragment key={id}>
          {dividerBefore ? <div className="pi-settings-nav-divider" role="separator" /> : null}
          <button id={hook} type="button" data-settings-section={id} aria-current={section === id ? "page" : undefined} aria-label={t(label)} onClick={() => open(id)}>
            <span className="pi-settings-nav-icon"><span><Icon size={18} stroke={1.7} /></span></span>
            <span className="pi-settings-nav-text"><span>{t(label)}</span><IconChevronRight className="pi-settings-chevron" size={15} /></span>
          </button>
        </Fragment>)}
      </nav>
      <Crossfade id="settings-content" className="pi-settings-content" data-section={page ?? undefined} layerKey={page ?? ""} fade={!fullScreen || wasContent.current}>
        {page === "general" ? <div className="pi-settings-page" id="settings-general"><GeneralSettings onReset={onReset} layoutContext={layoutContext} api={actions.api} /></div> : null}
        {page === "appearance" ? <div className="pi-settings-page" id="settings-appearance"><AppearanceSettings setShowImages={actions.setShowImages} api={actions.api} /></div> : null}
        {page === "targets" ? <div className="pi-settings-page" id="settings-targets"><TargetManagement key={targetAddSerial} actions={actions} mobile={fullScreen} initialAdd={targetAddSerial > 0} /></div> : null}
        {page === "artifacts" ? <div className="pi-settings-page" id="settings-artifacts"><ArtifactsPanel actions={actions} /></div> : null}
        {page === "provider-auth" ? <div className="pi-settings-page" id="settings-provider-auth"><ProviderAuthSettings api={actions.api} /></div> : null}
        {page === "entries" ? <div className="pi-settings-page"><EntriesSettings api={actions.api} /></div> : null}
        {page === "main-space" ? <div className="pi-settings-page" id="settings-main-space"><MainSpaceSettings actions={actions} /></div> : null}
        {page === "subsessions" ? <div className="pi-settings-page" id="settings-subsessions"><SubsessionSettings actions={actions} mobile={fullScreen} /></div> : null}
        {page === "tools" || page === "skills" ? <CapabilitiesPanel key={page} kind={page} actions={actions} mobile={fullScreen} initialProvider={page === "tools" ? toolsFocus ?? undefined : undefined} /> : null}
        {page === "plugins" ? <PluginsPanel actions={actions} gatewayRestartUnit={gatewayRestartUnit} mobile={fullScreen} onOpenTools={openTools} /> : null}
        {page === "memory" ? <MemoryDialog actions={actions} mobile={fullScreen} /> : null}
        {page === "soul" ? <div className="pi-settings-page" id="settings-soul"><SoulSettings api={actions.api} /></div> : null}
        {page === "system" ? <div className="pi-settings-page" id="settings-system"><SystemSettings gatewayRestartUnit={gatewayRestartUnit} authEnabled={authEnabled} actions={actions} /></div> : null}
        {page === "archive" ? <div className="pi-settings-page" id="settings-archive"><ArchiveDialog actions={actions} onViewHistory={onClose} /></div> : null}
      </Crossfade>
    </div></SettingsEscapeHold>
  </Modal>;
}
export default memo(SettingsDialog);
