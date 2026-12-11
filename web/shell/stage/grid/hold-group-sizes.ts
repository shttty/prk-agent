import type { GridSize, SizingRecord, StageApi } from "./grid-types.ts";
import { layout } from "../../layout/layout-store.ts";
import { splitAxes } from "./split-axes.ts";
import { chatGroup } from "./chat-group.ts";
import { lockChat } from "./lock-chat.ts";
import { refitPreferred } from "./refit-preferred.ts";
import { leafExtents } from "./leaf-extents.ts";
import { stageGrid } from "./grid-of.ts";
import { GROUP_LIMITS } from "./stage-constants.ts";
import { motionMs } from "../../../design-system/motion/motion-ms.ts";
import { prefersReducedMotion } from "../../../design-system/motion/prefers-reduced-motion.ts";

/** The main area (`main()`: its group id; null: the chat's) absorbs changes of the stage's own size (window, session
 * sidebar, pinned directory column): the groups around it keep theirs. dockview groups have no layout priority, so
 * while the stage resizes every other group is held at its size along the split that separates it from the main area
 * (min = max through the public `setConstraints`; the axis comes from the serialized grid), and released 200 ms after
 * the last change. Held permanently, dockview would disable their handles. The triggers fire before the new size is
 * laid out: the window's `resize` event and the layout store (sidebar width or folding, directory column), which App
 * and the stage render from. On release the grid is laid out from the groups' preferred sizes (`sizing`, see
 * preferredSizes and refitPreferred): groups squeezed under the main area's floor give way, and get their size back
 * when the room returns. Layout changes in between are passive for `sizing`. `size()`: the grid element's size, laid
 * out on release (see applyPreset). Returns `{ dispose }`. */
export function holdGroupSizes(api: StageApi, main: () => string | null, size: GridSize, sizing: SizingRecord, gridEl?: HTMLElement | null) {
  let held = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const releaseDelay = () => (prefersReducedMotion() ? 200 : Math.max(200, motionMs("base") + 80));
  const anchor = () => {
    const id = main();
    return (id && api.getGroup(id)) || chatGroup(api);
  };
  const others = () => { const kept = anchor(); return api.groups.filter((group) => group !== kept); };
  const release = () => {
    held = false;
    for (const group of others()) { if (group === chatGroup(api)) lockChat(api); else group.api.setConstraints(GROUP_LIMITS); }
    const { width, height } = size();
    api.layout(width, height, true); // dockview re-enables the handles only when it lays out
    refitPreferred(api, width, height, main(), sizing.get());
    sizing.settle(leafExtents({ ...stageGrid(api.toJSON().grid), width, height }));
  };
  const hold = () => {
    if (api.hasMaximizedGroup()) return;
    const kept = anchor();
    if (!held && kept) {
      held = true;
      sizing.squeezing();
      const axes = splitAxes(stageGrid(api.toJSON().grid), (group) => group.id === kept.id);
      for (const group of others()) {
        const axis = axes.get(group.id);
        const length = Math.round(axis === "x" ? group.api.width : group.api.height);
        if (!axis || !length) continue;
        group.api.setConstraints(axis === "x" ? { ...GROUP_LIMITS, minimumWidth: length, maximumWidth: length } : { ...GROUP_LIMITS, minimumHeight: length, maximumHeight: length });
      }
    }
    clearTimeout(timer);
    timer = setTimeout(release, releaseDelay()); // after dockview and CSS sidebar/tree width transitions settle
  };
  // Only layout values that change the stage's own size: a popover directory opening or closing must not hold the
  // groups (a split or drop right after it would then take its room from the main area instead).
  const frame = () => { const s = layout.get(); const pinned = s.treePinned && s.treeOpen; return [s.sessionOpen, s.sessionOpen ? s.sessionWidth : 0, pinned, pinned ? s.treeWidth : 0].join(); };
  let seen = frame();
  const observer = gridEl ? new ResizeObserver(() => {
    if (!held) return;
    const { width, height } = size();
    if (width > 0 && height > 0) api.layout(width, height);
    clearTimeout(timer);
    timer = setTimeout(release, 140);
  }) : null;
  if (observer && gridEl) observer.observe(gridEl);
  window.addEventListener("resize", hold);
  const unsubscribe = layout.subscribe(() => { const next = frame(); if (next !== seen) { seen = next; hold(); } });
  const added = api.onDidAddGroup((group) => { if (group !== chatGroup(api)) group.api.setConstraints(GROUP_LIMITS); });
  for (const group of api.groups) if (group !== chatGroup(api)) group.api.setConstraints(GROUP_LIMITS);
  return { dispose() { clearTimeout(timer); observer?.disconnect(); window.removeEventListener("resize", hold); unsubscribe(); added.dispose(); } };
}
