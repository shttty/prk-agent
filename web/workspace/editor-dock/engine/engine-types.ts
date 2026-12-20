import type { DockviewApi, AddPanelOptions, IDockviewPanel } from "dockview-react";
import type { PathPanel } from "../../editor-layout/editor-layout-types.ts";

/** The desktop exposes only the workspace commands; the phone owns its full Dockview and its own layout file. */
export type WorkPanel = Pick<IDockviewPanel, "id" | "params"> & {
  api: Pick<IDockviewPanel["api"], "component" | "setActive" | "close" | "updateParameters" | "setTitle">;
};
export type WorkGroup = { id: string; panels: WorkPanel[] };
export type StageHost = {
  panels: WorkPanel[]; groups: WorkGroup[]; activeGroup?: WorkGroup; activePanel?: WorkPanel;
  getPanel: (id: string) => WorkPanel | undefined;
  addPanel: (options: AddPanelOptions) => void;
};
export type EngineHost = DockviewApi | StageHost;

type Unsubscribe = () => void;

/** The workspace's tab operations on a dock; the dock keeps its own state. */
export type Engine = {
  restore: (raw: string) => string[];
  listen: () => void;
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
  mergeGroups: () => void;
  onChange: (listener: (json: string | null) => void) => Unsubscribe;
  onActivePath: (listener: (path: string | null) => void) => Unsubscribe;
  onPanelRemoved: (listener: (path: string | null) => void) => Unsubscribe;
  dispose: () => void;
  openTerminal: (name: string, focus?: boolean) => boolean;
  closeTerminal: (name: string) => void;
  terminalNames: () => string[];
};

/** The engine's host and listeners plus its own operations bound to them; each operation file takes this first. */
export type EngineContext = Engine & {
  api: EngineHost;
  subscriptions: { dispose: () => void }[];
  changeListeners: Set<(json: string | null) => void>;
  activeListeners: Set<(path: string | null) => void>;
  removedListeners: Set<(path: string | null) => void>;
  panelsOf: (component: string) => PathPanel[];
  panels: () => PathPanel[];
  emitChange: () => void;
};
