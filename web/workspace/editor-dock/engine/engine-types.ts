import type { PathPanel, SavedPanel } from "../../editor-layout/editor-layout-types.ts";

type PanelParams = NonNullable<SavedPanel["params"]>;
export type WorkPanel = {
  id: string; params: PanelParams;
  api: {
    component: string; setActive: () => void; close: () => void;
    updateParameters: (params: PanelParams) => void; setTitle: (title: string) => void;
  };
};
export type EngineHost = {
  panels: WorkPanel[]; activePanel?: WorkPanel;
  getPanel: (id: string) => WorkPanel | undefined;
  addPanel: (options: { id: string; component: string; title: string; params?: PanelParams; inactive?: boolean }) => void;
};

/** The workspace's tab operations on a dock; the dock keeps its own state. */
export type Engine = {
  openFile: (path: string) => string;
  findByPath: (path: string) => string | null;
  paths: () => string[];
  count: () => number;
  openDiff: (path: string) => string;
  openPrompt: () => void;
  activePath: () => string | null;
  close: (id: string) => void;
  closePaths: (gone: string) => void;
  renamePaths: (from: string, to: string) => void;
  openTerminal: (name: string, focus?: boolean) => boolean;
  closeTerminal: (name: string) => void;
  terminalNames: () => string[];
};

/** The engine's host plus its own operations bound to them; each operation file takes this first. */
export type EngineContext = Engine & {
  api: EngineHost;
  panelsOf: (component: string) => PathPanel[];
  panels: () => PathPanel[];
};
