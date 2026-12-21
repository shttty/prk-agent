import type { SavedGroup } from "../../../workspace/editor-layout/editor-layout-types.ts";
export type { GridLeaf, GridBranch, GridNode, StageGrid } from "../../../workspace/editor-layout/editor-layout-types.ts";

export type Extent = { width: number; height: number };

/** Group id -> its size. */
export type Extents = Record<string, Extent>;

/** Which serialized group is the main area and which is the chat's (see mainTests). */
export type GridTests<L = SavedGroup> = { isMain: (group: L) => boolean; isChat: (group: L) => boolean };

/** What the stage's grid element measures (its own box, not the stored size). */
export type GridSize = () => Extent;
