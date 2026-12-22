import { useBackToClose } from "../../design-system/overlay/use-back-to-close.ts";
import { useTranslation } from "react-i18next";
import type { ReactNode } from "react";
import type { PageApi } from "../../shell/page/page-types.ts";
import type { DirEntry } from "../file-paths/path-types.ts";
import type { DiffRequest, TerminalRequest } from "../session-workspace/workspace-types.ts";
import { Box, Group } from "@mantine/core";
import { useEffect, useLayoutEffect, useReducer, useRef, useState } from "react";
import { createEngine } from "../editor-dock/engine/assemble-engine.ts";
import { mergeSavedLayout } from "../editor-layout/merge-saved-layout.ts";
import { flexModel } from "../../shell/stage/grid/flex-model.ts";
import { saveStage } from "../../shell/stage/grid/save-stage.ts";
import { workspaceView } from "../../shell/stage/grid/workspace-view.ts";
import { StageLayout } from "../../shell/stage/StageLayout.tsx";
import "flexlayout-react/style/light.css";
import "../../shell/stage/flex-layout.css";
import "../editor-dock/editor-dock.css";
import { useLayout } from "../../shell/layout/use-layout.ts";
import { editorLayoutKey } from "../editor-layout/editor-layout-key.ts";
import FileTree from "../file-tree/FileTree.tsx";
import { Tooltip } from "@mantine/core";
import { ActionIcon } from "@mantine/core";
import { IconFolder } from "@tabler/icons-react";
import { IconTerminal2 } from "@tabler/icons-react";
import { EditorContext } from "../file-editor/editor-context.ts";
import { TerminalContext } from "../terminal/terminal-context.ts";
import TerminalDockPanel from "../terminal/TerminalDockPanel.tsx";
import { nextShellName } from "../terminal/next-shell-name.ts";
import { DebugToolsMenu } from "../debug-tools/DebugToolsMenu.tsx";
import { useSessionWorkspace } from "../session-workspace/use-session-workspace.ts";
import { WorkspaceDialogs } from "../session-workspace/WorkspaceDialogs.tsx";
import "./pane.css";
import "../file-tree/file-tree.css";

type WorkspacePaneProps = {
  api: PageApi; sessionId: string; target: string; cwd: string; hidden: boolean; controls: ReactNode; place: string; refreshKey: string; terminalEnabled: boolean;
  onEditorOpen: (open: boolean) => void; diffRequest: DiffRequest | null; onDiffServed: () => void; terminalRequest: TerminalRequest | null; onTerminalServed: () => void; onQuote: (text: string) => void;
};

/** Phone: the session's workspace as a full-screen overlay. A bar on top (directory sheet, new shell, `controls` = its
 * close button), the dock with one tab row (no drag or split), the directory as a sheet over it. The desktop shows the
 * same tabs in its stage grid (shell/stage). The terminal (xterm) is in this chunk, not split off: the page fetches the
 * chunk before the first open, and a lazy part would still hold the shell back for React's Suspense reveal throttle. */
export default function WorkspacePane({ api, sessionId, target, cwd, hidden, controls, place, refreshKey, terminalEnabled, onEditorOpen, diffRequest, onDiffServed, terminalRequest, onTerminalServed, onQuote }: WorkspacePaneProps) {
  const { t } = useTranslation();
  const box = useRef<HTMLDivElement>(null);
  const [dock, setDock] = useState<{ model: ReturnType<typeof flexModel>; engine: ReturnType<typeof createEngine>; save: () => void } | null>(null);
  const [, redraw] = useReducer((i: number) => i + 1, 0);
  const engine = dock?.engine ?? null;
  const hasTabs = Boolean(engine?.count());
  const activePath = engine?.activePath() ?? null;
  const { treeOpen, resets } = useLayout();
  // The overlay opens on the directory sheet, unless a terminal can open (then its tab is what shows).
  const [sheet, setSheet] = useState(!terminalEnabled);
  useBackToClose(!hidden && sheet && hasTabs, () => setSheet(false), true);
  const resetsSeen = useRef(resets);
  const work = useSessionWorkspace({ api, sessionId, target, engine, place, terminalEnabled, hidden, refreshKey, terminalRequest, onTerminalServed, onQuote, onShown: () => setSheet(false) });
  const { store, metadata } = work;

  useLayoutEffect(() => {
    const element = box.current;
    if (!element) return;
    const key = editorLayoutKey(sessionId);
    const saved = mergeSavedLayout(window.localStorage.getItem(key) ?? "");
    const singleGroup = saved?.activeGroup ?? "1";
    const model = flexModel(saved ?? {
      activeGroup: singleGroup, panels: {},
      grid: { orientation: "HORIZONTAL", width: element.clientWidth, height: element.clientHeight,
        root: { type: "leaf", data: { id: singleGroup, views: [] } } },
    }, "phone");
    const created = createEngine(workspaceView({ model, singleGroup }, store.forget));
    store.markRestored(created.paths());
    const save = () => {
      if (created.count()) {
        const grid = saveStage(model, { width: element.clientWidth, height: element.clientHeight });
        window.localStorage.setItem(key, JSON.stringify(grid));
      } else window.localStorage.removeItem(key);
      redraw();
    };
    model.addChangeListener(save);
    setDock({ model, engine: created, save });
    return () => model.removeChangeListener(save);
  }, [store, sessionId]);

  useEffect(() => { onEditorOpen?.(hasTabs); }, [hasTabs, onEditorOpen]);
  // A file clicked in the monitor card asks for its diff tab; the request is served once the editor exists, then cleared.
  useEffect(() => {
    if (!engine || !diffRequest || diffRequest.sessionId !== sessionId) return;
    engine.openDiff(diffRequest.path);
    setSheet(false);
    onDiffServed?.();
  }, [engine, diffRequest, sessionId, onDiffServed]);
  // The live pane is already one group. Commit that shape on reset even for an untouched legacy split.
  useEffect(() => {
    if (!dock || resets === resetsSeen.current) return;
    resetsSeen.current = resets;
    dock.save();
  }, [resets, dock]);

  const newTerminal = () => {
    engine?.openTerminal(nextShellName([...engine.terminalNames(), ...Object.keys(metadata)]), true);
    setSheet(false);
  };
  const openFile = (entry: DirEntry) => {
    engine?.openFile(entry.path);
    setSheet(false);
  };

  return <section className="pi-workspace-pane" id="workspace-pane" hidden={hidden} data-compact="true" data-tree={treeOpen ? "open" : "closed"} data-editor={hasTabs ? "open" : "closed"} aria-label={t("workspace.pane.label")}>
    <Group component="header" className="pi-pane-bar" gap={5} wrap="nowrap" h="2.6rem" px="0.5rem">
      <Tooltip label={t("workspace.pane.treeHint")}><ActionIcon id="toggle-tree" size={26} variant={sheet ? "light" : "subtle"} color="gray" aria-label={t("workspace.pane.treeLabel")} aria-pressed={sheet} onClick={() => setSheet((value) => !value)}><IconFolder size={17} /></ActionIcon></Tooltip>
      {terminalEnabled ? <Tooltip label={t("workspace.pane.terminalHint")}><ActionIcon id="new-terminal" size={26} variant="subtle" color="gray" aria-label={t("workspace.pane.terminalLabel")} onClick={newTerminal}><IconTerminal2 size={17} /></ActionIcon></Tooltip> : null}
      <DebugToolsMenu engine={engine} onOpened={() => setSheet(false)} />
      <Box flex={1} />
      <Group gap={2} wrap="nowrap" className="pi-pane-controls">{controls}</Group>
    </Group>
    <div className="pi-pane-body">
      <EditorContext.Provider value={work.editor}>
        <TerminalContext.Provider value={work.terminal}>
          <div className="pi-editor" id="editor-area" ref={box}>
            {dock && <StageLayout model={dock.model} TerminalPanel={TerminalDockPanel} />}
          </div>
        </TerminalContext.Provider>
      </EditorContext.Provider>
      <aside className="pi-tree is-sheet" id="file-tree" hidden={!(sheet || !hasTabs)}>
        <FileTree api={api} sessionId={sessionId} target={target} environment={`${target}\n${cwd}`} activePath={activePath}
          visible={!hidden && (sheet || !hasTabs)}
          onOpenFile={openFile}
          onMoved={(from, to) => { store.remap(from, to); engine?.renamePaths(from, to); }}
          onDeleted={(path) => { store.drop(path); engine?.closePaths(path); }}
          onOverwritten={(paths) => store.reloadOpen(paths)}
          hasUnsaved={(path) => store.dirtyUnder(path)}
          pinned={false} onTogglePin={null} onCollapse={null} />
      </aside>
    </div>
    <WorkspaceDialogs work={work} engine={engine} />
  </section>;
}
