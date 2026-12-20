import { Actions, type Action } from "flexlayout-react";
import { createEngine } from "../../../workspace/editor-dock/engine/assemble-engine.ts";
import { layout } from "../../layout/layout-store.ts";
import { readGrid } from "../../layout/read-grid.ts";
import { saveGrid } from "../../layout/save-grid.ts";
import { applyPreset } from "../presets/apply-preset.ts";
import { presetOf } from "../presets/preset-of.ts";
import { resolvePreset } from "../presets/resolve-preset.ts";
import type { Preset } from "../presets/preset-types.ts";
import type { GridSize } from "./grid-types.ts";
import { chatGroup } from "./chat-group.ts";
import { cornerGroup } from "./corner-group.ts";
import { fitPreferred } from "./fit-preferred.ts";
import { flexModel } from "./flex-model.ts";
import { stageGrid } from "./grid-of.ts";
import { leafExtents } from "./leaf-extents.ts";
import { refitPreferred } from "./refit-preferred.ts";
import { saveStage } from "./save-stage.ts";
import { seedGrid } from "./seed-grid.ts";
import { updatePreferred } from "./update-preferred.ts";
import { workspaceView } from "./workspace-view.ts";

/** One live model per desktop stage. Only direct layout edits change preferred sizes; window and sidebar
 * resizing consume those preferences without overwriting them. */
export function stageDock(sessionId: string, size: GridSize, forget: (path: string) => void, redraw: () => void) {
  const seed = seedGrid(readGrid(sessionId), size());
  let { main, preferred } = seed;
  let laid = leafExtents(stageGrid(seed.saved.grid));
  const stage = { model: flexModel(seed.saved), lastGroup: seed.saved.activeGroup };
  const engine = createEngine(workspaceView(stage, size, forget));
  const snapshot = () => saveStage(stage.model, size());
  const takeSplitSizes = () => {
    const current = leafExtents(snapshot().grid);
    if (Object.keys(current).length !== Object.keys(laid).length) {
      preferred = updatePreferred(preferred, laid, current, main ?? chatGroup(stage.model).getId());
      laid = current;
    }
  };
  takeSplitSizes();
  let corner = cornerGroup(snapshot().grid);
  const save = () => {
    const current = snapshot();
    corner = cornerGroup(current.grid);
    const active = current.activeGroup;
    if (active && active !== chatGroup(stage.model).getId()) stage.lastGroup = active;
    saveGrid(sessionId, { ...current, main, preferred });
    redraw();
  };
  const fit = () => {
    const { width, height } = size();
    if (!width || !height) return;
    const fitted = fitPreferred(snapshot().grid, preferred, width, height, main);
    refitPreferred(stage.model, fitted);
    laid = leafExtents(fitted);
  };
  const arrange = (preset: Preset) => {
    const applied = applyPreset(snapshot(), preset, size());
    const model = flexModel(applied.saved, stage.model);
    stage.model.removeChangeListener(changed);
    stage.model = model;
    model.addChangeListener(changed);
    main = applied.main;
    preferred = applied.preferred;
    laid = leafExtents(stageGrid(applied.saved.grid));
    takeSplitSizes();
    save();
  };
  function changed(action: Action) {
    if (action.isAdjusting() || action.userData === "fit" || action.type === Actions.MAXIMIZE_TOGGLE) return;
    if (action.type === Actions.ADD_TAB && (Object.keys(laid).length === 1 || (action.userData?.main && !main && Object.keys(laid).length === 2))) {
      // The first workspace tab can itself be main (e.g. layout 2).
      arrange(resolvePreset(layout.get().lastPreset));
      return;
    }
    const current = leafExtents(snapshot().grid);
    const previous = preferred;
    if (main && !current[main]) main = null;
    preferred = updatePreferred(preferred, laid, current, main ?? chatGroup(stage.model).getId());
    laid = current;
    if (action.type === Actions.ADD_TAB && action.userData) {
      const { id, initialWidth, initialHeight } = action.userData;
      const group = stage.model.getNodeById(id)?.getParent()?.getId();
      const desired = group && preferred[group];
      if (desired) {
        // Flex splits the reference in half. A named column/row has its own space in the
        // preset; opening it must not turn that temporary half into the reference's new size.
        const reference: string = action.data.toNode;
        const existing = previous[reference];
        const sibling = preferred[reference];
        if (existing && sibling) {
          if (initialWidth !== undefined) sibling.width = existing.width;
          if (initialHeight !== undefined) sibling.height = existing.height;
        }
        desired.width = initialWidth ?? desired.width;
        desired.height = initialHeight ?? desired.height;
        fit();
      }
    }
    save();
  }
  stage.model.addChangeListener(changed);
  return {
    engine, fit, arrange,
    get model() { return stage.model; },
    get corner() { return corner; },
    get groups() { return Object.keys(laid).length; },
    capture: (open: boolean) => presetOf(snapshot(), open, main, preferred),
    show(open: boolean) {
      const chat = chatGroup(stage.model);
      if (chat.isMaximized() === open) stage.model.doAction(Actions.maximizeToggle(chat.getId()));
    },
    dispose() { stage.model.removeChangeListener(changed); engine.dispose(); },
  };
}
