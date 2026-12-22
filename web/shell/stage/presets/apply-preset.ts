import type { SavedLayout } from "../../../workspace/editor-layout/editor-layout-types.ts";
import type { Extents, Extent } from "../grid/grid-types.ts";
import type { Preset } from "./preset-types.ts";
import { leafExtents } from "../grid/leaf-extents.ts";
import { holdsChat } from "../grid/stage-constants.ts";
import { leaves } from "../../../workspace/editor-layout/leaves.ts";
import { arrangeByPreset } from "./arrange-by-preset.ts";

/** Preserve requested rather than temporarily squeezed dimensions. */
export function applyPreset(current: SavedLayout, preset: Preset, { width, height }: Extent) {
  const { saved, main, asked } = arrangeByPreset(preset, current, width, height);
  const laid = leafExtents(saved.grid);
  const anchor = main ?? leaves(saved.grid.root)?.find(holdsChat)?.id;
  const preferred: Extents = Object.fromEntries(Object.entries(laid).filter(([id]) => id !== anchor)
    .map(([id, extent]) => [id, { ...extent, ...asked[id] }]));
  return { saved, main, preferred };
}
