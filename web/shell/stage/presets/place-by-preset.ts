import type { GridNode } from "../grid/grid-types.ts";
import type { PanelPlacement, Preset, PresetKind, Slot } from "./preset-types.ts";
import { isChatSlot } from "./preset-kinds.ts";
import { planSlots } from "./plan-slots.ts";
import { slotAreas } from "./slot-areas.ts";
import { slotLeaves } from "./slot-leaves.ts";

/** The live stage as placement sees it: the chat's group, the active workspace group and each workspace group's kinds. */
type LiveStage = { chat: string; active: string | null; groups: { id: string; kinds: PresetKind[] }[] };

/** Index path from `node` down to the leaf `test` picks, or null. */
function pathTo(node: GridNode<Slot>, test: (data: Slot) => boolean): number[] | null {
  if (node.type === "leaf") return test(node.data) ? [] : null;
  for (const [index, child] of node.data.entries()) { const rest = pathTo(child, test); if (rest) return [index, ...rest]; }
  return null;
}

/** Join the active group of the same kind, otherwise split at the preset's first divergence
 * from the existing workspace. A single mixed slot becomes files above terminals. */
export function placeByPreset(layout: Preset, kind: PresetKind | undefined, live: LiveStage, size: { width: number; height: number }): PanelPlacement {
  const plan = planSlots(layout, size.width, size.height);
  const slots = slotLeaves(plan.root).filter((leaf) => !isChatSlot(leaf.data));
  const areas = slotAreas(plan);
  const target = slots.find((leaf) => kind && leaf.data.kinds.includes(kind)) ?? [...slots].sort((a, b) => (areas.get(b.data.slot) ?? 0) - (areas.get(a.data.slot) ?? 0))[0];
  const pool = live.groups.filter((group) => kind && group.kinds.includes(kind));
  const chosen = pool.find((group) => group.id === live.active) ?? pool[0];
  if (chosen) return { position: { referenceGroup: chosen.id } };
  const existing = live.groups.find((group) => group.id === live.active) ?? live.groups[0];
  const other = slots.find((leaf) => existing?.kinds.some((value) => leaf.data.kinds.includes(value)));
  if (existing && (!other || !target || other === target)) {
    return { position: { referenceGroup: existing.id, direction: kind === "terminal" ? "below" : "above" } };
  }
  const toSlot = pathTo(plan.root, (data) => data.slot === target?.data.slot);
  const reference = other && existing ? existing.id : live.chat;
  const toAnchor = pathTo(plan.root, other ? (data) => data.slot === other.data.slot : isChatSlot);
  if (!toSlot || !toAnchor) return { position: { referenceGroup: live.chat, direction: "right" } };
  let depth = 0;
  let node = plan.root;
  while (toSlot[depth] === toAnchor[depth] && node.type === "branch") node = node.data[toSlot[depth++] ?? 0] ?? node;
  const horizontal = (plan.orientation !== "VERTICAL") === (depth % 2 === 0);
  const before = (toSlot[depth] ?? 0) < (toAnchor[depth] ?? 0);
  const extent = node.type === "branch" ? node.data[toSlot[depth] ?? 0]?.size : undefined;
  return { main: target?.data.main, position: { referenceGroup: reference, direction: horizontal ? (before ? "left" : "right") : (before ? "above" : "below") }, ...(horizontal ? { initialWidth: extent } : { initialHeight: extent }) };
}
