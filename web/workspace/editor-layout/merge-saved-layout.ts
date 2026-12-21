import { parseSavedLayout } from "./parse-saved-layout.ts";
import { leaves } from "./leaves.ts";
import type { SavedLayout } from "./editor-layout-types.ts";

export function mergeSavedLayout(raw: string): SavedLayout | null {
  const layout = parseSavedLayout(raw);
  if (!layout) return null;
  const groups = leaves(layout.grid.root) ?? [];
  const first = groups[0];
  if (!first) return null;
  const active = groups.find((group) => group.id === layout.activeGroup) ?? first;
  const data = { ...first, views: groups.flatMap((group) => group.views), activeView: active.activeView ?? active.views[0] };
  const root = { type: "branch" as const, data: [{ type: "leaf" as const, data, size: layout.grid.width }], size: layout.grid.height };
  return { grid: { ...layout.grid, orientation: "HORIZONTAL", root }, panels: layout.panels, activeGroup: first.id };
}
