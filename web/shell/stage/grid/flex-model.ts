import { DockLocation, Model, RowNode, TabNode, TabSetNode, type IJsonRowNode, type IJsonTabSetNode } from "flexlayout-react";
import type { SerializedDockview } from "dockview-react";
import type { GridNode } from "./grid-types.ts";
import { stageGrid } from "./grid-of.ts";
import { CHAT_ID, CHAT_VIEW_MIN, GROUP_LIMITS, holdsChat } from "./stage-constants.ts";
import { KINDS, WORK_KINDS } from "../presets/preset-kinds.ts";
import { chatGroup } from "./chat-group.ts";

/** Only the stage's split tree changes owner. Panel IDs survive preset changes so FlexLayout adopts their views. */
export function flexModel(saved: SerializedDockview, previous?: Model) {
  const grid = stageGrid(saved.grid);
  const build = (node: GridNode): IJsonRowNode | IJsonTabSetNode => {
    const weight = node.size;
    if (node.type === "branch") return { type: "row", weight, children: node.data.map(build) };
    const group = node.data;
    const chat = holdsChat(group);
    // Split mixed saved slots in place. The original ID (including main and active group) follows
    // the selected tab. Each kind keeps its own order and, on a preset switch, its visible tab.
    const parts = WORK_KINDS.map((kind) => group.views.filter((id) => KINDS[saved.panels[id]?.contentComponent ?? ""] === kind));
    if (parts.every((views) => views.length)) {
      const active = group.activeView ?? group.views[0];
      return { type: "row", weight, children: parts.map((views) => {
        const keep = active !== undefined && views.includes(active);
        const selected = views.find((id) => {
          const tab = previous?.getNodeById(id);
          return tab instanceof TabNode && tab.isSelected();
        });
        return build({ type: "leaf", data: { id: keep ? group.id : `${group.id}:split`, views, activeView: keep ? active : selected ?? views[0] } });
      }) };
    }
    return {
      type: "tabset", id: group.id, weight, active: group.id === saved.activeGroup,
      selected: Math.max(0, group.views.indexOf(group.activeView ?? "")),
      ...(chat ? { enableTabStrip: false, enableClose: false, enableDrag: false, minWidth: CHAT_VIEW_MIN.width, minHeight: CHAT_VIEW_MIN.height } : {}),
      children: group.views.map((id) => {
        const panel = saved.panels[id];
        return { type: "tab", id, component: panel?.contentComponent, name: panel?.title ?? id, config: panel?.params,
          ...(id === CHAT_ID ? { enableDrag: false, contentClassName: "pi-stage-chat" } : {}) };
      }),
    };
  };
  const model = Model.fromJson({
    global: {
      rootOrientationVertical: grid.orientation === "VERTICAL",
      tabSetEnableMaximize: false, tabSetEnableClose: true, tabSetEnableCloseButton: false, tabSetEnableTabGroups: false,
      tabSetEnableActiveIcon: false, tabSetMinWidth: GROUP_LIMITS.minimumWidth, tabSetMinHeight: GROUP_LIMITS.minimumHeight,
      tabEnableRenderOnDemand: false, tabEnableClose: false, tabEnableRename: false, tabEnablePin: false,
      tabEnableScrollbars: false, tabEnableFloat: false, tabEnablePopout: false,
    },
    layout: { type: "row", children: (grid.root.type === "branch" ? grid.root.data : [grid.root]).map(build) },
  }, previous);
  const chat = chatGroup(model);
  // Disabling the center zone would reinterpret a center drop as a split on the nearest edge.
  const kind = (node: TabNode | TabSetNode) => KINDS[(node instanceof TabNode ? node : node.getSelectedNode())?.getComponent() ?? ""];
  model.setOnAllowDrop((drag, { location, node }) => {
    if (node === chat) return location !== DockLocation.CENTER && location !== DockLocation.TOP;
    if (location === DockLocation.CENTER && node instanceof TabSetNode) {
      return (drag instanceof TabNode || drag instanceof TabSetNode) && kind(drag) === kind(node);
    }
    return !(node instanceof RowNode && location === DockLocation.TOP);
  });
  return model;
}
