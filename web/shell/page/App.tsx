import { useTranslation } from "react-i18next";
import type { PublicExecutionTarget } from "../../../src/gateway/wire/web-types.ts";
import type { CssVars, DialogState, PageStore, WorkbenchState } from "./page-types.ts";
import type { StageShape } from "../stage/stage-types.ts";
import type { DiffRequest, TerminalRequest } from "../../workspace/session-workspace/workspace-types.ts";
import type WorkspacePaneView from "../../workspace/pane/WorkspacePane.tsx";
import "./page.css";
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useWorkbench } from "../../workbench/subscription/use-workbench.js";
import { useMediaQuery } from "@mantine/hooks";
import { useLayout } from "../layout/use-layout.ts";
import { useElementWidth } from "../layout/use-element-width.ts";
import { useTerminalShortcut } from "./chrome/use-terminal-shortcut.ts";
import { useDialogRouting } from "./dialogs/use-dialog-routing.ts";
import { AskAlert } from "../../chat/ask-alert/AskAlert.jsx";
import { useDialogActions } from "./dialogs/use-dialog-actions.ts";
import { Sidebar } from "../../sessions/sidebar/Sidebar.jsx";
import { layout } from "../layout/layout-store.ts";
import { setWorkspaceOpen } from "./chrome/set-workspace-open.ts";
import { quoteDraft } from "../../chat/composer/quote-draft.js";
import { ActionIcon, Button, Drawer, Group, Loader, Notification, Overlay, Text, Title } from "@mantine/core";
import { IconPlugConnected } from "@tabler/icons-react";
import { toggleWorkspace } from "./chrome/toggle-workspace.ts";
import { IconX } from "@tabler/icons-react";
import { MonitorSlot } from "../../monitor/panel/monitor-slot.ts";
import { SessionTitleMenu } from "./chrome/SessionTitleMenu.tsx";
import { Topbar } from "./chrome/Topbar.tsx";
import { ChatColumn } from "./ChatColumn.tsx";
import { ChromeMotion } from "./chrome/ChromeMotion.tsx";
import { useChromeWidths } from "./chrome/use-chrome-widths.ts";
import { useMonitorFold } from "./chrome/use-monitor-fold.ts";
import { usePresence } from "../../design-system/motion/use-presence.ts";
import { RAIL_WIDTH } from "../../sessions/sidebar/sidebar-constants.ts";
import { resetLayout as resetPageLayout } from "./chrome/reset-layout.ts";
import { layoutContext as pageLayoutContext } from "./chrome/layout-context.ts";
import { SessionBanners } from "./banners/SessionBanners.tsx";
import { CARD_GAP } from "../layout/layout-table.ts";
import { AppDialogs } from "./dialogs/AppDialogs.tsx";
import { selectedListedRow } from "../../workbench/payloads/selected-listed-row.ts";
import { findSessionRow } from "../../workbench/payloads/find-session-row.js";
import { useBackToClose } from "../../design-system/overlay/use-back-to-close.ts";
// Desktop: chat and workspace share one FlexLayout grid loaded with the first session.
const DesktopStage = lazy(() => import("../stage/DesktopStage.tsx"));

const loadMonitor = () => import("../../monitor/panel/MonitorPanel.tsx");
void loadMonitor();
const MonitorPanel = lazy(loadMonitor);
/** The page shell. Its store subscription covers only the fields below; regions subscribe to their own (see useWorkbench). */
export default function App({ store }: { store: PageStore }) {
  const { t } = useTranslation();
  const selectedSessionId = useWorkbench((state: WorkbenchState) => state.selectedSessionId);
  const sessionRow = useWorkbench((state: WorkbenchState) => findSessionRow(state, state.selectedSessionId));
  const status = useWorkbench((state: WorkbenchState) => state.session.snapshot?.state || selectedListedRow(state)?.state);
  const recovering = useWorkbench((state: WorkbenchState) => state.session.pending.has("recovering"));
  const notice = useWorkbench((state: WorkbenchState) => state.session.notice);
  // Selection and the first stream snapshot both replace session notices.
  const [reloadWarning, setReloadWarning] = useState<string | null>(null);
  const service = useWorkbench((state: WorkbenchState) => state.service);
  const hasTargets = useWorkbench((state: WorkbenchState) => state.targets.length > 0);
  const targetLabel = useWorkbench((state: WorkbenchState) => state.targets.find((target: PublicExecutionTarget) => target.id === selectedListedRow(state)?.target)?.label);
  const terminalRefreshKey = useWorkbench((state: WorkbenchState) => `${state.session.streamId || ""}:${state.session.terminalRefreshKey}`);
  const actions = store.actions;
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const mobile = useMediaQuery("(width < 48em)", false, { getInitialValueInEffect: false });
  const [dialog, setDialog] = useState<DialogState | null>(null);
  // Chrome state (session sidebar, workspace, directory, their sizes) lives in the layout store.
  const chrome = useLayout();
  const { workspaceOpen } = chrome;
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsSection, setSettingsSection] = useState<string | null>(null);
  // Whether the mounted workspace of `sessionRow` has a tab open (reported by the stage / phone pane; the layout code
  // context records it).
  const [editorOpen, setEditorOpen] = useState<{ sessionId: string | null; open: boolean }>({ sessionId: null, open: false });
  const shell = useRef<HTMLDivElement>(null);
  const desktopSidebar = useRef<HTMLDivElement>(null);
  const shellWidth = useElementWidth(shell);
  const { fit, compact, sidebarWidth, treeMax, sessionSplitter } = useChromeWidths({ mobile, shellWidth, chrome });
  // Half-screen: the list temporarily covers the stage, without changing the saved wide-screen choice.
  const sessionBarOpen = compact ? sidebarOpen : chrome.sessionOpen;
  // Phone: the monitor sheet opens on demand (not saved). Desktop: a narrow chat column or open workspace folds the panel
  // to its button; `monitorPeek` is the user unfolding it as an overlay.
  const [monitorSlot, setMonitorSlot] = useState<HTMLDivElement | null>(null);
  const [monitorSheet, setMonitorSheet] = useState(false);
  const [monitorPeek, setMonitorPeek] = useState(false);
  // Bottom edge of the banner stack inside the chat column (0 = no stack): the plugin toasts start below it.
  const [bannerBottom, setBannerBottom] = useState(0);
  // Desktop: the chat's place in the stage grid as last laid out (see measureShape); null until the stage measured it.
  const [stageShape, setStageShape] = useState<StageShape | null>(null);
  // Phone: worker whose workspace was opened at least once: it stays mounted (hidden) afterwards so unsaved tabs, the
  // editor layout and the terminal's xterm connections survive collapsing. Recorded after the fact: opening mounts the pane
  // in the same render that hides the top bar's toggle.
  const [seenWorkspace, setSeenWorkspace] = useState<string | null>(null);
  // Phone: the overlay's code, fetched once a session shows rather than on the tap that first mounts it, so that tap renders
  // it at once and PanelMotion slides it in (a lazy component would first suspend and show nothing).
  const [WorkspacePane, setWorkspacePane] = useState<typeof WorkspacePaneView | null>(null);
  const sessionRequest = useRef(0);
  // Bumped when a dialog opens so its form state starts fresh; only the content remounts,
  // the modal itself stays mounted so closing returns focus to whatever opened the first dialog.
  const [dialogSerial, setDialogSerial] = useState(0);
  const toggleSessionBar = useCallback(() => {
    if (compact) setSidebarOpen((shown) => !shown);
    else layout.set({ sessionOpen: !layout.get().sessionOpen });
  }, [compact]);
  const closeDrawer = useCallback(() => setSidebarOpen(false), []);
  useBackToClose(mobile && sidebarOpen, closeDrawer);
  const activeSessionId = useWorkbench((state: WorkbenchState) => state.selectedSessionId && state.sessions.has(state.selectedSessionId) ? state.selectedSessionId : null);
  const closed = status === "closed" || sessionRow?.state === "closed";
  // No runtime and its last start failed; the next message tries again.
  const unavailable = Boolean(sessionRow && (status === "unavailable" || sessionRow.state === "unavailable"));
  // Every session has a Jupyter workspace; terminals additionally need a live runtime.
  const workspaceSessionId = activeSessionId;
  const terminalSessionId = workspaceSessionId && !closed && !unavailable ? workspaceSessionId : null;
  const workspaceAvailable = Boolean(workspaceSessionId || terminalSessionId);
  useTerminalShortcut({ enabled: workspaceAvailable });
  useEffect(() => { if (workspaceOpen && workspaceSessionId) setSeenWorkspace(workspaceSessionId); }, [workspaceOpen, workspaceSessionId]);
  useEffect(() => { if (mobile && workspaceSessionId) void import("../../workspace/pane/WorkspacePane.tsx").then((module) => setWorkspacePane(() => module.default)); }, [mobile, workspaceSessionId]);
  useEffect(() => { void store.start(); return () => store.dispose(); }, [store]);
  useEffect(() => {
    if (dialog?.sessionId && dialog.sessionId !== selectedSessionId) setDialog(null);
  }, [dialog, selectedSessionId]);
  useEffect(() => setSidebarOpen(false), [mobile, compact]);
  const { selectSession, open, openSettings, openSettingsSection, sessionAction } = useDialogRouting({ setReloadWarning, sessionRequest, setDialog, actions, setSidebarOpen, setSettingsSection, setSettingsOpen, setDialogSerial, store });
  const dialogMatches = !dialog?.sessionId || dialog.sessionId === selectedSessionId;
  // Stable per dialog: dialogs key their data loading on `actions`, so a fresh object on every
  // App render (any store update) would refetch, unmount open dropdowns and reset selections.
  const dialogSessionId = dialog?.sessionId;
  const { dialogActions } = useDialogActions({ actions, store, dialogSessionId });
  const sidebarMounted = usePresence(sessionBarOpen, desktopSidebar, "--pi-panel-open");
  const sidebar = <Sidebar actions={actions} mobile={mobile} compact={compact} collapsed={!sessionBarOpen} panelMounted={mobile || sidebarMounted} onToggleCollapse={toggleSessionBar} onClose={closeDrawer} onOpen={open} onSettings={openSettings} onSessionAction={sessionAction} onSelected={selectSession} />;
  const [diffRequest, setDiffRequest] = useState<DiffRequest | null>(null);
  const clearDiffRequest = useCallback(() => setDiffRequest(null), []);
  const [terminalRequest, setTerminalRequest] = useState<TerminalRequest | null>(null);
  const viewTerminal = useCallback((sessionId: string, { name, generation }: { name: string; generation: string }) => {
    if (sessionId !== workspaceSessionId || !terminalSessionId) return;
    if (mobile) setMonitorSheet(false);
    setWorkspaceOpen(true);
    setTerminalRequest({ sessionId, name, generation });
  }, [mobile, terminalSessionId, workspaceSessionId]);
  const clearTerminalRequest = useCallback(() => setTerminalRequest(null), []);
  // A terminal selection quoted into this session's composer (the dock shows the selected session's shells). The phone's
  // workspace overlay covers the chat, so it closes first.
  const quoteToComposer = useCallback((text: string) => {
    if (mobile) setWorkspaceOpen(false);
    actions.setDraft(quoteDraft(store.getSnapshot().draft, text));
    window.setTimeout(() => document.getElementById("composer")?.focus(), 0);
  }, [mobile, actions, store]);
  const recoverButton = sessionRow && (closed || unavailable)
    ? mobile ? <ActionIcon id="topbar-recover" variant="light" size={34} aria-label={t("shell.page.recover")} title={t("shell.page.recover")} loading={recovering} onClick={() => void actions.recoverSession("auto")}><IconPlugConnected size={18} /></ActionIcon>
      : <Button id="topbar-recover" size="compact-sm" variant="light" leftSection={<IconPlugConnected size={14} />} loading={recovering} onClick={() => void actions.recoverSession("auto")}>{t("shell.page.recover")}</Button> : null;
  // The workspace (files, diffs, terminals) belongs to every session row; the toggle is enabled wherever there is one.
  const workspaceShown = Boolean(workspaceSessionId) && workspaceOpen;
  const [prevWorkspaceShown, setPrevWorkspaceShown] = useState(workspaceShown);
  if (workspaceShown !== prevWorkspaceShown) {
    setPrevWorkspaceShown(workspaceShown);
    if (workspaceShown && monitorPeek) setMonitorPeek(false);
  }
  // Phone: the workspace overlay's own close button.
  useBackToClose(mobile && workspaceShown, () => setWorkspaceOpen(false));
  const closeWorkspace = mobile ? <ActionIcon id="toggle-workspace" variant="subtle" color="gray" aria-label={t("shell.page.closeWorkspace")} onClick={() => setWorkspaceOpen(false)}><IconX size={17} /></ActionIcon> : null;
  const chatWidth = stageShape?.chatWidth ?? fit?.chat ?? 0;
  const filesOpen = Boolean(workspaceSessionId) && editorOpen.sessionId === workspaceSessionId && editorOpen.open;
  // Monitor panel: desktop at the right of the chat column, unfolded from the pill at its top corner (folded is saved
  // layout), phone a sheet on demand.
  const { monitorNarrow, monitorUnfolded, toggleMonitor } = useMonitorFold({ mobile, fit: mobile ? null : { chat: chatWidth }, chrome, monitorPeek, sessionRow, monitorSheet, sidebarOpen, setMonitorPeek, workspaceOpen: workspaceShown, setMonitorSheet });
  const closeMonitorSheet = useCallback(() => setMonitorSheet(false), []);
  const afterMonitorClose = useBackToClose(mobile && monitorUnfolded, closeMonitorSheet);
  // Open a destination after the phone sheet's history entry is gone, so Back can't undo the selection.
  const openMonitorDiff = useCallback((path: string) => {
    if (!workspaceSessionId) return;
    afterMonitorClose(() => {
      setWorkspaceOpen(true);
      setDiffRequest({ sessionId: workspaceSessionId, path });
    });
  }, [afterMonitorClose, workspaceSessionId]);
  const selectMonitorChild = useCallback((name: string) => afterMonitorClose(() => selectSession(name)), [afterMonitorClose, selectSession]);
  const monitorPlace = !sessionRow ? "" : targetLabel || sessionRow.target || "";
  // A session retarget also changes the source of its chart history.
  const monitorPanel = monitorUnfolded && sessionRow ? <Suspense fallback={null}><MonitorPanel activityRef={setMonitorSlot} key={JSON.stringify([sessionRow.sessionId, sessionRow.target])} actions={actions} sessionRow={sessionRow} mobile={mobile} place={monitorPlace} onClose={toggleMonitor} onOpenDiff={openMonitorDiff} onSelectSession={selectMonitorChild} /></Suspense> : null;
  const onEditorOpen = useCallback((open: boolean) => setEditorOpen({ sessionId: workspaceSessionId, open }), [workspaceSessionId]);
  const resetLayout = useCallback(() => resetPageLayout(workspaceSessionId, seenWorkspace === workspaceSessionId), [workspaceSessionId, seenWorkspace]);
  const layoutContext = useCallback(() => pageLayoutContext(mobile, sessionRow, closed, status, filesOpen), [mobile, sessionRow, closed, status, filesOpen]);
  const closeDialog = useCallback(() => setDialog(null), []);
  const closeSettings = useCallback(() => setSettingsOpen(false), []);
  // Session banners float over the top of the conversation column (the empty view when there is no session).
  const banners = <SessionBanners actions={actions} onBottom={setBannerBottom} />;
  const titleMenu = sessionRow && <SessionTitleMenu mobile={mobile} key={sessionRow.sessionId} actions={actions} sessionRow={sessionRow} onSessionAction={sessionAction} />;
  const chatColumn = sessionRow ? <ChatColumn titleMenu={titleMenu} mobile={mobile} actions={actions} sessionRow={sessionRow} selectedSessionId={selectedSessionId} banners={banners} bannerBottom={bannerBottom}
    chatWidth={chatWidth} monitor={monitorUnfolded ? (monitorNarrow ? "overlay" : "panel") : "chip"} monitorUnfolded={monitorUnfolded} monitorPanel={monitorPanel} onToggleMonitor={toggleMonitor} onViewTerminal={viewTerminal} onOpenSettings={openSettingsSection} /> : null;
  const shellStyle: CssVars = { "--pi-card-gap": `${CARD_GAP}px`, ...(!mobile && sidebarWidth ? { "--pi-sidebar-width": `${sidebarWidth}px`, "--pi-rail-width": `${RAIL_WIDTH}px` } : {}) };
  const dismissList = compact && sidebarOpen ? closeDrawer : undefined;
  return <div className="workbench" id="app-shell" ref={shell} data-compact={compact || undefined} data-desktop-stage={!mobile && sessionRow ? "" : undefined} style={shellStyle}>
    <AskAlert onOpen={selectSession} />
    {!mobile && <div className="desktop-sidebar" ref={desktopSidebar} data-collapsed={sessionBarOpen ? undefined : "true"}>{sidebar}</div>}
    <ChromeMotion mobile={mobile} monitor={monitorUnfolded} pane={mobile && workspaceShown} workspace={workspaceShown} />
    {!mobile && !compact && sessionBarOpen ? <div className="pi-splitter is-x is-session" id="session-splitter" aria-label={t("shell.page.resizeSessions")} {...sessionSplitter} /> : null}
    <Drawer opened={mobile && sidebarOpen} inert={!mobile || !sidebarOpen} keepMounted onClose={closeDrawer} withCloseButton={false} size="min(320px, 100%)" overlayProps={{ backgroundOpacity: 0.4 }} classNames={{ body: "mobile-sidebar-body" }}>
      {mobile && sidebar}
    </Drawer>
    <main className="workspace" id="workspace" onPointerDownCapture={dismissList} onFocusCapture={dismissList}>
      <Topbar titleMenu={titleMenu} mobile={mobile} sessionRow={sessionRow} status={status} place={monitorPlace} sidebarOpen={sidebarOpen} onOpenSidebar={() => setSidebarOpen(true)} recoverButton={recoverButton}
        monitorSheet={monitorSheet} onToggleMonitor={toggleMonitor} workspaceAvailable={workspaceAvailable} workspaceOpen={workspaceOpen} onToggleWorkspace={() => { if (!workspaceOpen) setMonitorSheet(false); toggleWorkspace(); }} />
      {(notice || reloadWarning) && <Notification className="workbench-notice" role="status" aria-live="polite" color={reloadWarning || notice?.tone === "warning" ? "yellow" : "blue"}
        closeButtonProps={{ "aria-label": t("shell.page.closeNotice") }} onClose={() => { setReloadWarning(null); actions.clearNotice(); }}>
        {reloadWarning && <div>{reloadWarning}</div>}{notice?.text}</Notification>}
      {sessionRow ? <div className="chat-container">
        {mobile && monitorPanel && <><Overlay component="button" type="button" fixed bd={0} bg="transparent" zIndex="var(--pi-z-monitor)"
          aria-label={t("shell.page.closeMonitor")} data-action="close-monitor-sheet" onClick={closeMonitorSheet} />{monitorPanel}</>}
        <MonitorSlot value={monitorSlot && monitorSlot.dataset.monitorSession === selectedSessionId ? { host: monitorSlot, afterClose: afterMonitorClose } : null}><div className="pi-stage">
        {mobile ? <div className="pi-columns">
          {chatColumn}
          {workspaceSessionId && (workspaceOpen || seenWorkspace === workspaceSessionId) && WorkspacePane ? <WorkspacePane key={workspaceSessionId} api={actions.api} sessionId={workspaceSessionId} target={sessionRow.target ?? ""} cwd={sessionRow.cwd ?? ""} hidden={!workspaceOpen} controls={workspaceOpen ? closeWorkspace : null} place={monitorPlace} refreshKey={terminalRefreshKey} terminalEnabled={Boolean(terminalSessionId)} onEditorOpen={onEditorOpen} diffRequest={diffRequest} onDiffServed={clearDiffRequest} terminalRequest={terminalRequest} onTerminalServed={clearTerminalRequest} onQuote={quoteToComposer} /> : null}
        </div> : <Suspense fallback={null}><DesktopStage treeMax={treeMax} key={workspaceSessionId} api={actions.api} sessionId={workspaceSessionId ?? ""} target={sessionRow.target ?? ""} cwd={sessionRow.cwd ?? ""} place={monitorPlace} refreshKey={terminalRefreshKey}
          terminalEnabled={Boolean(terminalSessionId)} workspaceAvailable={workspaceAvailable} recoverButton={recoverButton} chat={chatColumn} onShape={setStageShape} onEditorOpen={onEditorOpen} diffRequest={diffRequest} onDiffServed={clearDiffRequest} terminalRequest={terminalRequest} onTerminalServed={clearTerminalRequest} onQuote={quoteToComposer} /></Suspense>}
      </div></MonitorSlot></div> : <section className="empty-view" id="empty-view">
        {banners}
        {service === "loading" ? <><Loader size="sm" /><Text c="dimmed">{t("shell.page.connecting")}</Text></> : <>
          <div className="empty-wordmark" aria-hidden="true">prk-agent</div>
          <Title order={2} size="h2">{service === "error" ? t("shell.page.unavailable") : t("shell.page.start")}</Title>
          {service === "error" ? <Button id="retry-load" onClick={() => actions.start()}>{t("shell.page.retry")}</Button> : <Group justify="center"><Button id="create-session-empty" onClick={() => open("create")}>{t("shell.page.create")}</Button>{!hasTargets && <Button id="add-target-empty" variant="default" onClick={() => open("targets")}>{t("shell.page.addTarget")}</Button>}</Group>}
        </>}
      </section>}
    </main>
    <AppDialogs dialog={dialog} dialogMatches={dialogMatches} dialogSerial={dialogSerial} actions={actions} dialogActions={dialogActions} mobile={mobile} onCloseDialog={closeDialog}
      settingsOpen={settingsOpen} settingsSection={settingsSection} onCloseSettings={closeSettings} onReset={resetLayout} layoutContext={layoutContext} />
  </div>;
}
