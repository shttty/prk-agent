import { Actions, RowNode, type Action, type Model } from "flexlayout-react";
import type { GridNode, StageGrid } from "./grid-types.ts";

/** The fitted grid has the live tree's shape. Change only split weights, never the tabs. */
export function refitPreferred(model: Model, fitted: StageGrid) {
  const edits: Action[] = [];
  const visit = (row: RowNode, branch: GridNode) => {
    if (branch.type !== "branch") return;
    if (branch.data.length > 1) edits.push(Actions.adjustWeights(row.getId(), branch.data.map((child) => Math.max(1, child.size ?? 1))));
    row.getChildren().forEach((child, i) => {
      const node = branch.data[i];
      if (child instanceof RowNode && node) visit(child, node);
    });
  };
  const root = model.getRootRow();
  if (root) visit(root, fitted.root);
  if (edits.length) model.doAction(Actions.group(edits).setUserData("fit"));
}
