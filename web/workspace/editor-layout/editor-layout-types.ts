/** A file or diff tab as the editor tracks it: the dock panel id and the path it shows. */
export type PathPanel = { id: string; path: string };

/** Persisted editor v4 and desktop grids share this format, independent of the live layout model. */
export type SavedGroup = { id: string; views: string[]; activeView?: string; locked?: boolean; hideHeader?: boolean };
export type SavedPanel = {
  id: string; contentComponent?: string; tabComponent?: string; title?: string;
  params?: { path?: string; name?: string }; renderer?: string;
};
export type Orientation = "HORIZONTAL" | "VERTICAL";
export type GridLeaf<L = SavedGroup> = { type: "leaf"; data: L; size?: number; visible?: boolean };
export type GridBranch<L = SavedGroup> = { type: "branch"; data: GridNode<L>[]; size?: number; visible?: boolean };
export type GridNode<L = SavedGroup> = GridLeaf<L> | GridBranch<L>;
export type StageGrid<L = SavedGroup> = { orientation: Orientation; width: number; height: number; root: GridNode<L> };
export type SavedLayout = { grid: StageGrid; panels: Record<string, SavedPanel>; activeGroup?: string };
