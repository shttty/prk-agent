import { TREE_MIN } from "../layout/layout-table.ts";

const TREE_MAX = 560;

/** Saved widths fitted to the space left by the stage, without rewriting the preference on resize. */
export const clampTreeWidth = (value: number, available = TREE_MAX) => Math.round(Math.max(TREE_MIN, Math.min(TREE_MAX, available, value)));
