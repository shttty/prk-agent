import { RowNode, TabSetNode, type Model } from "flexlayout-react";
import { Orientation, type SerializedDockview } from "dockview-react";
import type { Extent, GridNode, StageGrid } from "./grid-types.ts";
import { CHAT_ID } from "./stage-constants.ts";
import { tabParams } from "./tab-params.ts";
import { TERMINAL_COMPONENT, TERMINAL_RENDERER } from "../../../workspace/editor-layout/editor-layout-constants.ts";

/** Persist the original grid format. Weights, unlike DOM rectangles, remain meaningful while chat is maximized.
 * Splitter handles overlay the row, taking no space out of it. */
export function saveStage(model: Model, size: Extent) {
  const panels: SerializedDockview["panels"] = {};
  const root = model.getRootRow();
  if (!root) throw new Error("Missing stage root");
  const collect = (node: RowNode | TabSetNode, length: number, breadth: number): GridNode => {
    if (node instanceof TabSetNode) {
      const views = node.getTabNodes().map((tab) => {
        const id = tab.getId();
        const component = tab.getComponent();
        panels[id] = { id, contentComponent: component, title: tab.getName(),
          ...(id === CHAT_ID ? {} : { tabComponent: component, params: tabParams(tab) }),
          ...(component === TERMINAL_COMPONENT ? { renderer: TERMINAL_RENDERER } : {}) };
        return id;
      });
      return { type: "leaf", size: breadth, data: { id: node.getId(), views, activeView: node.getSelectedNode()?.getId(),
        ...(views.includes(CHAT_ID) ? { locked: true, hideHeader: true } : {}) } };
    }
    const children = node.getChildren().filter((child) => child instanceof RowNode || child instanceof TabSetNode);
    const total = children.reduce((sum, child) => sum + child.getWeight(), 0);
    return { type: "branch", size: breadth, data: children.map((child) => collect(child, breadth, length * child.getWeight() / total)) };
  };
  const vertical = model.isRootOrientationVertical();
  const grid: StageGrid = { ...size, orientation: vertical ? Orientation.VERTICAL : Orientation.HORIZONTAL,
    root: collect(root, vertical ? size.height : size.width, vertical ? size.width : size.height) };
  return { grid, panels, activeGroup: model.getActiveTabset()?.getId() };
}
