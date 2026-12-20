import { Actions, DockLocation, TabNode, TabSetNode, type Model } from "flexlayout-react";
import type { StageHost, WorkPanel, WorkGroup } from "../../../workspace/editor-dock/engine/engine-types.ts";
import { FILE_COMPONENT } from "../../../workspace/editor-layout/editor-layout-constants.ts";
import { layout } from "../../layout/layout-store.ts";
import { KINDS } from "../presets/preset-kinds.ts";
import { placeByPreset } from "../presets/place-by-preset.ts";
import { resolvePreset } from "../presets/resolve-preset.ts";
import type { GridSize } from "./grid-types.ts";
import { CHAT_ID } from "./stage-constants.ts";
import { chatGroup } from "./chat-group.ts";
import { tabParams } from "./tab-params.ts";

const sides = { left: DockLocation.LEFT, right: DockLocation.RIGHT, above: DockLocation.TOP, below: DockLocation.BOTTOM };

/** A live projection, never a second list of panels. The same workspace commands serve both engines. */
export function workspaceView(stage: { model: Model; lastGroup?: string }, size: GridSize, forget: (path: string) => void): StageHost {
  const panel = (tab: TabNode): WorkPanel => {
    const id = tab.getId();
    const params = tabParams(tab);
    const component = tab.getComponent() ?? "";
    return { id, params, api: {
      component,
      setActive: () => stage.model.doAction(Actions.selectTab(id)),
      close: () => {
        stage.model.doAction(Actions.deleteTab(id));
        if (component === FILE_COMPONENT && params.path) forget(params.path);
      },
      updateParameters: (config) => stage.model.doAction(Actions.updateNodeAttributes(id, { config })),
      setTitle: (title) => stage.model.doAction(Actions.renameTab(id, title)),
    } };
  };
  const view: StageHost = {
    get groups() {
      const groups: WorkGroup[] = [];
      const chat = chatGroup(stage.model);
      stage.model.visitNodes((node) => {
        if (node instanceof TabSetNode && node !== chat) groups.push({ id: node.getId(), panels: node.getTabNodes().map(panel) });
      });
      return groups;
    },
    get panels() { return view.groups.flatMap((group) => group.panels); },
    get activeGroup() { return view.groups.find((group) => group.id === stage.lastGroup); },
    get activePanel() {
      const active = stage.model.getActiveTabset()?.getSelectedNode();
      return active && active.getId() !== CHAT_ID ? panel(active) : undefined;
    },
    getPanel(id) {
      const tab = stage.model.getNodeById(id);
      return tab instanceof TabNode && id !== CHAT_ID ? panel(tab) : undefined;
    },
    addPanel({ id, component, params, title, inactive }) {
      const live = {
        chat: chatGroup(stage.model).getId(), active: stage.lastGroup ?? null,
        groups: view.groups.map((group) => ({ id: group.id, kinds: [...new Set(group.panels.flatMap((item) => KINDS[item.api.component] ?? []))] })),
      };
      const preset = resolvePreset(layout.get().lastPreset);
      const { position, initialWidth, initialHeight, main } = placeByPreset(preset, KINDS[component], live, size());
      const side = position.direction ? sides[position.direction] : DockLocation.CENTER;
      const add = Actions.addTab({ type: "tab", id, component, config: params, name: title }, position.referenceGroup, side, -1, !inactive);
      if (position.direction) add.setUserData({ id, initialWidth, initialHeight, main });
      stage.model.doAction(add);
    },
  };
  return view;
}
