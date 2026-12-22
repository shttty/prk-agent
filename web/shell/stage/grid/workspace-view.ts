import { Actions, DockLocation, TabNode, TabSetNode, type Model } from "flexlayout-react";
import type { EngineHost, WorkPanel } from "../../../workspace/editor-dock/engine/engine-types.ts";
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

type WorkspaceStage = { model: Model; lastGroup?: string; size: GridSize } | { model: Model; singleGroup: string };

/** A live projection, never a second list of panels. */
export function workspaceView(stage: WorkspaceStage, forget: (path: string) => void): EngineHost {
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
  const groups = () => {
    const result: TabSetNode[] = [];
    const chat = "singleGroup" in stage ? undefined : chatGroup(stage.model);
    stage.model.visitNodes((node) => { if (node instanceof TabSetNode && node !== chat) result.push(node); });
    return result;
  };
  return {
    get panels() { return groups().flatMap((group) => group.getTabNodes().map(panel)); },
    get activePanel() {
      const active = stage.model.getActiveTabset()?.getSelectedNode();
      return active && active.getId() !== CHAT_ID ? panel(active) : undefined;
    },
    getPanel(id) {
      const tab = stage.model.getNodeById(id);
      return tab instanceof TabNode && id !== CHAT_ID ? panel(tab) : undefined;
    },
    addPanel({ id, component, params, title, inactive }) {
      const tab = { type: "tab", id, component, config: params, name: title };
      if ("singleGroup" in stage) {
        stage.model.doAction(Actions.addTab(tab, stage.singleGroup, DockLocation.CENTER, -1, !inactive));
        return;
      }
      const live = {
        chat: chatGroup(stage.model).getId(), active: stage.lastGroup ?? null,
        groups: groups().map((group) => ({ id: group.getId(), kinds: [...new Set(group.getTabNodes().flatMap((item) => KINDS[item.getComponent() ?? ""] ?? []))] })),
      };
      const preset = resolvePreset(layout.get().lastPreset);
      const { position, initialWidth, initialHeight, main } = placeByPreset(preset, KINDS[component], live, stage.size());
      const side = position.direction ? sides[position.direction] : DockLocation.CENTER;
      const add = Actions.addTab(tab, position.referenceGroup, side, -1, !inactive);
      if (position.direction) add.setUserData({ id, initialWidth, initialHeight, main });
      stage.model.doAction(add);
    },
  };
}
