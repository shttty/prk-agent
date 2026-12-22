import type { SavedLayout } from "../../../workspace/editor-layout/editor-layout-types.ts";
import type { GridNode, Extents } from "../grid/grid-types.ts";
import type { Preset, PresetNode } from "./preset-types.ts";
import { KINDS } from "./preset-kinds.ts";
import { mainTests } from "../grid/main-tests.ts";
import { withPreferred } from "../grid/with-preferred.ts";

/** The arrangement of a serialized stage grid as a layout: the same split tree, each group's
 * preferred size (`preferred`: group id -> `{ width, height }`; else its size now), each group reduced to the kinds of
 * panel it holds, the main area's group (`main`: its id; null: the chat's) marked. No file, diff or shell is
 * recorded. */
export function presetOf(saved: SavedLayout, workspaceOpen: boolean, main: string | null, preferred: Extents = {}): Preset {
  const { isMain } = mainTests(main);
  const kindsOf = (views: readonly string[]) => [...new Set(views.flatMap((id) => KINDS[saved.panels[id]?.contentComponent ?? ""] ?? []))].sort();
  const node = (from: GridNode): PresetNode => (from.type === "leaf"
    ? { type: "leaf", kinds: kindsOf(from.data.views), size: from.size ?? null, ...(isMain(from.data) ? { main: true as const } : {}) }
    : { type: "branch", size: from.size ?? null, data: from.data.map(node) });
  const root = node(withPreferred(saved.grid, preferred).root);
  if (root.type !== "branch") throw new Error("The stage grid's root is a group.");
  return { orientation: saved.grid.orientation, workspaceOpen, root };
}
