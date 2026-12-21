import { createContext, type ComponentType, type ComponentProps, Suspense, useCallback, useContext, useSyncExternalStore, type ReactNode } from "react";
import { TabNode, type Model } from "flexlayout-react";
import { FilePanel } from "../../workspace/file-editor/FilePanel.tsx";
import { DiffPanel } from "../../workspace/diff-view/DiffPanel.tsx";
import { PromptPanel } from "../../workspace/prompt-view/PromptPanel.tsx";
import { useEditorContext } from "../../workspace/file-editor/use-editor-context.ts";
import { FILE_COMPONENT, DIFF_COMPONENT, PROMPT_COMPONENT, TERMINAL_COMPONENT } from "../../workspace/editor-layout/editor-layout-constants.ts";
import { tabParams } from "./grid/tab-params.ts";
import type TerminalDockPanel from "../../workspace/terminal/TerminalDockPanel.tsx";

export type StageTerminal = ComponentType<ComponentProps<typeof TerminalDockPanel>>;

export const StageChat = createContext<ReactNode>(null);
export const StageModel = createContext<Model | null>(null);

/** FlexLayout keeps hidden views mounted across model swaps. Subscribe by ID so a hidden view also
 * follows renames and the replacement model, without redrawing every editor on each splitter tick. */
export function StageContent({ id, TerminalPanel }: { id: string; TerminalPanel: StageTerminal }) {
  const model = useContext(StageModel);
  const { closeTab } = useEditorContext();
  const node = model?.getNodeById(id);
  const tab = node instanceof TabNode ? node : null;
  const subscribe = useCallback((notify: () => void) => {
    model?.addChangeListener(notify);
    return () => model?.removeChangeListener(notify);
  }, [model]);
  const visible = useSyncExternalStore(subscribe, () => Boolean(tab?.isSelected() && !model?.getMaximizedTabset()));
  const path = useSyncExternalStore(subscribe, () => tab && tabParams(tab).path);
  if (!tab) return null;
  switch (tab.getComponent()) {
    case FILE_COMPONENT: return path && <FilePanel id={id} path={path} visible={visible} />;
    case DIFF_COMPONENT: return path && <DiffPanel id={id} path={path} visible={visible} />;
    case PROMPT_COMPONENT: return <PromptPanel visible={visible} />;
    case TERMINAL_COMPONENT: {
      const name = tabParams(tab).name;
      return name && <Suspense fallback={null}><TerminalPanel name={name} visible={visible} onEnded={() => closeTab(id)} /></Suspense>;
    }
    default: return null;
  }
}
