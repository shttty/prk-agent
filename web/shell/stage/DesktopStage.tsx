import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import { lazy, useCallback, useEffect, useEffectEvent, useLayoutEffect, useRef, useState, useReducer } from "react";
import "../../workspace/editor-dock/editor-dock.css";
import "../../workspace/file-tree/file-tree.css";
import "flexlayout-react/style/light.css";
import "./stage.css";
import "./flex-layout.css";
import { stageDock } from "./grid/stage-dock.ts";
import { chatGroup } from "./grid/chat-group.ts";
import { StageChat } from "./StageContent.tsx";
import { StageLayout } from "./StageLayout.tsx";
import type { CssVars, PageApi } from "../page/page-types.ts";
import type { DiffRequest, TerminalRequest } from "../../workspace/session-workspace/workspace-types.ts";
import { EditorContext } from "../../workspace/file-editor/editor-context.ts";
import { TerminalContext } from "../../workspace/terminal/terminal-context.ts";
import { nextShellName } from "../../workspace/terminal/next-shell-name.ts";
import { useSessionWorkspace } from "../../workspace/session-workspace/use-session-workspace.ts";
import { WorkspaceDialogs } from "../../workspace/session-workspace/WorkspaceDialogs.tsx";
import { useLayout } from "../layout/use-layout.ts";
import { layout } from "../layout/layout-store.ts";
import { clampTreeWidth } from "./clamp-tree-width.ts";
import { StageControls } from "./StageControls.tsx";
import { StageCorner } from "./stage-corner.ts";
import { StageTree } from "./StageTree.tsx";
import { LayoutMenu } from "./presets/LayoutMenu.tsx";
import { DebugToolsMenu } from "../../workspace/debug-tools/DebugToolsMenu.tsx";
import { BUILTIN_PRESETS } from "./presets/builtin-presets.ts";
import type { Preset } from "./presets/preset-types.ts";
import { useWorkspaceVisibility } from "./use-workspace-visibility.ts";
import type { StageControlsHost, StageShape } from "./stage-types.ts";


const loadTerminal = () => import("../../workspace/terminal/TerminalDockPanel.tsx");
void loadTerminal();
const TerminalDockPanel = lazy(loadTerminal);

type DesktopStageProps = {
  treeMax?: number;
  api: PageApi; sessionId: string; target: string; cwd: string; place: string; refreshKey: string; terminalEnabled: boolean; workspaceAvailable: boolean;
  recoverButton: ReactNode; chat: ReactNode; onShape: (shape: StageShape) => void; onEditorOpen: (open: boolean) => void;
  diffRequest: DiffRequest | null; onDiffServed: () => void; terminalRequest: TerminalRequest | null; onTerminalServed: () => void; onQuote: (text: string) => void;
};

/** Keyed by session. Maximize chat to hide the workspace without unmounting editors or sockets. */
export default function DesktopStage({ treeMax, api, sessionId, target, cwd, place, refreshKey, terminalEnabled, workspaceAvailable, recoverButton, chat, onShape, onEditorOpen, diffRequest, onDiffServed, terminalRequest, onTerminalServed, onQuote }: DesktopStageProps) {
  const { workspaceOpen: open, treeOpen, treePinned, treeWidth: savedTreeWidth, resets } = useLayout();
  const treeWidth = clampTreeWidth(savedTreeWidth, treePinned ? treeMax : undefined);
  const resetsSeen = useRef(resets);
  const box = useRef<HTMLDivElement>(null);
  const [dock, setDock] = useState<ReturnType<typeof stageDock> | null>(null);
  const [, redraw] = useReducer((i: number) => i + 1, 0);
  const [cornerSlot, setCornerSlot] = useState<HTMLElement | null>(null);
  const engine = dock?.engine ?? null;
  const hasTabs = Boolean(engine?.count());
  const activePath = engine?.activePath() ?? null;
  const model = dock?.model;
  const corner = dock?.corner;
  const chatCorner = !open || !model || corner === chatGroup(model).getId();
  const work = useSessionWorkspace({ api, sessionId, target, engine, place, terminalEnabled, hidden: !open, refreshKey, terminalRequest, onTerminalServed, onQuote });
  const { store } = work;
  useWorkspaceVisibility({ engine, hidden: !open, hasTabs, treeOpen, terminalPending: terminalEnabled && !work.listed });

  useLayoutEffect(() => {
    const element = box.current;
    if (!element) return;
    const size = () => ({ width: element.clientWidth, height: element.clientHeight });
    const stage = stageDock(sessionId, size, store.forget, redraw);
    store.markRestored(stage.engine.paths());
    setDock(stage);
    const observer = new ResizeObserver(stage.fit);
    observer.observe(element);
    return () => { observer.disconnect(); stage.dispose(); };
  }, [sessionId, store]);
  useLayoutEffect(() => { dock?.show(open); }, [dock, open, model]);
  useEffect(() => { onEditorOpen(hasTabs); }, [hasTabs, onEditorOpen]);
  const groups = dock?.groups ?? 1;
  useLayoutEffect(() => {
    const chatCard = cornerSlot?.closest(".pi-chatcol");
    if (!chatCard || !model) return;
    const measure = () => {
      onShape({ groups, chatWidth: chatCard.clientWidth, chatCorner });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(chatCard);
    return () => observer.disconnect();
  }, [model, cornerSlot, onShape, chatCorner, groups]);
  const arrange = (preset: Preset, id: string) => {
    dock?.arrange(preset);
    layout.set({ workspaceOpen: preset.workspaceOpen, lastPreset: id });
  };
  const resetArrangement = useEffectEvent(() => arrange(BUILTIN_PRESETS[0].layout, BUILTIN_PRESETS[0].id));
  // "重置布局" applies built-in layout 1 to this session's grid (nothing closes; the layout store reset the rest).
  useEffect(() => {
    if (!dock || resets === resetsSeen.current) return;
    resetsSeen.current = resets;
    resetArrangement();
  }, [dock, resets]);
  // A file clicked in the monitor card opens its diff tab (the page opens the workspace); served once, then cleared.
  useEffect(() => {
    if (!engine || !diffRequest || diffRequest.sessionId !== sessionId) return;
    engine.openDiff(diffRequest.path);
    onDiffServed();
  }, [engine, diffRequest, sessionId, onDiffServed]);
  const newTerminal = useCallback(() => engine?.openTerminal(nextShellName([...engine.terminalNames(), ...Object.keys(work.metadata)]), true), [engine, work.metadata]);

  // The buttons are plain content of whichever region holds the stage's top-right corner: a pinned, open directory (its
  // header), else the chat column's strip while the chat holds the corner, else the corner group's tab row.
  const host: StageControlsHost = open && treePinned && treeOpen ? "tree" : chatCorner ? "chat" : "dock";
  const controls = <StageControls recoverButton={recoverButton} workspaceAvailable={workspaceAvailable} open={open} terminalEnabled={terminalEnabled} treeOpen={treeOpen} treePinned={treePinned} onNewTerminal={newTerminal} debugMenu={<DebugToolsMenu engine={engine} />}
    layoutMenu={dock ? <LayoutMenu onApply={arrange} onCapture={() => dock.capture(open)} /> : null} />;
  const treeStyle: CssVars = { "--pi-tree-width": `${treeWidth}px` };
  return <div className="pi-desktop-stage" id="desktop-stage" data-open={open ? "true" : undefined} style={treeStyle}>
    <div className="pi-stage-grid" ref={box}>
      <StageChat.Provider value={chat}>
        <StageCorner.Provider value={setCornerSlot}>
          <EditorContext.Provider value={work.editor}>
            <TerminalContext.Provider value={work.terminal}>
              {model && corner && <StageLayout model={model} TerminalPanel={TerminalDockPanel} corner={corner} controls={host === "dock" ? controls : null} />}
            </TerminalContext.Provider>
          </EditorContext.Provider>
        </StageCorner.Provider>
      </StageChat.Provider>
    </div>
    <StageTree api={api} sessionId={sessionId} target={target} cwd={cwd} shown={open} activePath={activePath} engine={engine} store={store} treeOpen={treeOpen} treePinned={treePinned} treeWidth={treeWidth} treeMax={treeMax} controls={host === "tree" ? controls : null} />
    {host === "chat" && cornerSlot ? createPortal(controls, cornerSlot) : null}
    <WorkspaceDialogs work={work} engine={engine} />
  </div>;
}
