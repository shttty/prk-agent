import { TREE_CARET, TREE_MARKER, TREE_ROW_INSET } from "../sidebar-constants.ts";

/** Where a row's children hang from: the centre of its marker column, given the row's left edge `x` and whether the row keeps a caret column. */
export function treeGuide(x: number, caret: boolean): number {
  return x + TREE_ROW_INSET + (caret ? TREE_CARET : 0) + TREE_MARKER / 2;
}
