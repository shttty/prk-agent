import type { SerializedDockview } from "dockview-react";
import type { Extents, Extent } from "../grid/grid-types.ts";
import type { Preset } from "./preset-types.ts";
import { leafExtents } from "../grid/leaf-extents.ts";
import { stageGrid } from "../grid/grid-of.ts";
import { holdsChat } from "../grid/stage-constants.ts";
import { leaves } from "../../../workspace/editor-layout/leaves.ts";
import { arrangeByPreset } from "./arrange-by-preset.ts";

/** Preserve requested rather than temporarily squeezed dimensions. */
export function applyPreset(current: SerializedDockview, preset: Preset, { width, height }: Extent) {
  const { dockview, main, asked } = arrangeByPreset(preset, current, width, height);
  const laid = leafExtents(stageGrid(dockview.grid));
  const anchor = main ?? leaves(dockview.grid.root)?.find(holdsChat)?.id;
  const preferred: Extents = Object.fromEntries(Object.entries(laid).filter(([id]) => id !== anchor)
    .map(([id, extent]) => [id, { ...extent, ...asked[id] }]));
  return { saved: dockview, main, preferred };
}
