import { motionMs } from "../../../design-system/motion/motion-ms.ts";
import { prefersReducedMotion } from "../../../design-system/motion/prefers-reduced-motion.ts";
import { readMotionToken } from "../../../design-system/motion/read-motion-token.ts";

type ViewGeometry = { axis: "x" | "y"; pos: number; size: number; visible: boolean; branchHidden: boolean };
type LockedGroup = { el: HTMLElement; width: number; height: number };

const px = (value: string) => { const n = Number.parseFloat(value); return Number.isFinite(n) ? n : 0; };
const hasChat = (el: HTMLElement) => el.querySelector(".pi-chatcol") !== null;

function readViews(gridEl: HTMLElement, live: boolean): Map<HTMLElement, ViewGeometry> {
  const map = new Map<HTMLElement, ViewGeometry>();
  for (const split of gridEl.querySelectorAll<HTMLElement>(".dv-split-view-container")) {
    const axis: "x" | "y" = split.classList.contains("dv-vertical") ? "y" : "x";
    const total = axis === "x" ? split.clientWidth : split.clientHeight;
    const views = [...split.querySelectorAll<HTMLElement>(":scope > .dv-view-container > .dv-view")];
    if (live) {
      for (const view of views) {
        const cs = getComputedStyle(view);
        map.set(view, { axis, pos: px(axis === "x" ? cs.left : cs.top), size: px(axis === "x" ? cs.width : cs.height), visible: view.classList.contains("visible"), branchHidden: false });
      }
      continue;
    }
    const visibleIndexes = views.map((view, index) => (view.classList.contains("visible") ? index : -1)).filter((index) => index >= 0);
    if (visibleIndexes.length === 0) {
      for (const view of views) map.set(view, { axis, pos: 0, size: 0, visible: false, branchHidden: true });
      continue;
    }
    const kept = visibleIndexes[0];
    if (visibleIndexes.length === 1 && kept !== undefined && views.length > 1) {
      views.forEach((view, index) => {
        if (index === kept) map.set(view, { axis, pos: 0, size: total, visible: true, branchHidden: false });
        else map.set(view, { axis, pos: index < kept ? 0 : total, size: 0, visible: false, branchHidden: false });
      });
      continue;
    }
    for (const view of views) {
      map.set(view, { axis, pos: px(axis === "x" ? view.style.left : view.style.top), size: px(axis === "x" ? view.style.width : view.style.height), visible: view.classList.contains("visible"), branchHidden: false });
    }
  }
  return map;
}

function readWorkGroups(gridEl: HTMLElement): Map<HTMLElement, { width: number; height: number }> {
  const sizes = new Map<HTMLElement, { width: number; height: number }>();
  for (const group of gridEl.querySelectorAll<HTMLElement>(".dv-groupview")) {
    if (hasChat(group)) continue;
    const width = group.offsetWidth;
    const height = group.offsetHeight;
    if (width > 0 && height > 0) sizes.set(group, { width, height });
  }
  return sizes;
}

function lockGroups(sizes: Map<HTMLElement, { width: number; height: number }>): LockedGroup[] {
  const locked: LockedGroup[] = [];
  for (const [el, { width, height }] of sizes) {
    el.style.width = `${width}px`;
    el.style.height = `${height}px`;
    el.style.minWidth = `${width}px`;
    el.style.minHeight = `${height}px`;
    locked.push({ el, width, height });
  }
  return locked;
}

function unlockGroups(locked: LockedGroup[]) {
  for (const { el } of locked) {
    el.style.removeProperty("width");
    el.style.removeProperty("height");
    el.style.removeProperty("min-width");
    el.style.removeProperty("min-height");
  }
}

/** Animates dockview view widths/positions with WAAPI on desktop workspace open/close without mutating dockview's own
 * inline style caches or interfering with sash drags, layout persistence, or xterm terminal refitting. */
export function animateStageToggle(stageEl: HTMLElement, gridEl: HTMLElement) {
  let animations: Animation[] = [];
  let locked: LockedGroup[] = [];
  let timer = 0;

  const clear = () => {
    window.clearTimeout(timer);
    timer = 0;
    for (const anim of animations) anim.cancel();
    animations = [];
    unlockGroups(locked);
    locked = [];
    delete stageEl.dataset.stageAnimating;
  };

  const play = (before: Map<HTMLElement, ViewGeometry>, after: Map<HTMLElement, ViewGeometry>, groupSizes: Map<HTMLElement, { width: number; height: number }>, opening: boolean) => {
    const duration = motionMs("base");
    const easing = readMotionToken("ease-sheet");
    const moving: Array<{ el: HTMLElement; from: ViewGeometry; to: ViewGeometry }> = [];
    for (const [el, to] of after) {
      const from = before.get(el);
      if (!from || from.axis !== to.axis) continue;
      if (to.branchHidden) {
        if (!from.branchHidden && from.size > 0) moving.push({ el, from, to: from });
        continue;
      }
      if (from.branchHidden) continue;
      if (Math.abs(to.pos - from.pos) <= 1 && Math.abs(to.size - from.size) <= 1) continue;
      moving.push({ el, from, to });
    }
    if (!moving.length) return;
    locked = lockGroups(groupSizes);
    stageEl.dataset.stageAnimating = opening ? "opening" : "closing";
    animations = moving.map(({ el, from, to }) => {
      const frames = from.axis === "x"
        ? [{ left: `${from.pos}px`, width: `${from.size}px` }, { left: `${to.pos}px`, width: `${to.size}px` }]
        : [{ top: `${from.pos}px`, height: `${from.size}px` }, { top: `${to.pos}px`, height: `${to.size}px` }];
      return el.animate(frames, { duration, easing });
    });
    const current = animations;
    const finish = () => { if (animations === current) clear(); };
    timer = window.setTimeout(finish, duration + 80);
    void Promise.all(current.map((anim) => anim.finished.catch(() => {}))).then(finish);
  };

  const run = (mutate: () => void, opening: boolean) => {
    if (prefersReducedMotion()) { clear(); mutate(); return; }
    const active = animations.length > 0;
    const before = readViews(gridEl, active);
    const savedGroups = active
      ? new Map(locked.map(({ el, width, height }) => [el, { width, height }]))
      : readWorkGroups(gridEl);
    clear();
    mutate();
    const after = readViews(gridEl, false);
    const groupSizes = opening ? readWorkGroups(gridEl) : savedGroups;
    play(before, after, groupSizes, opening);
  };

  const arrive = () => {
    if (prefersReducedMotion()) return;
    clear();
    const after = readViews(gridEl, false);
    const before = new Map<HTMLElement, ViewGeometry>();
    for (const split of gridEl.querySelectorAll<HTMLElement>(".dv-split-view-container")) {
      const axis: "x" | "y" = split.classList.contains("dv-vertical") ? "y" : "x";
      const total = axis === "x" ? split.clientWidth : split.clientHeight;
      const views = [...split.querySelectorAll<HTMLElement>(":scope > .dv-view-container > .dv-view")];
      const chatIndex = views.findIndex(hasChat);
      if (views.length < 2 || chatIndex < 0) continue;
      views.forEach((view, index) => {
        if (!after.has(view)) return;
        if (index === chatIndex) before.set(view, { axis, pos: 0, size: total, visible: true, branchHidden: false });
        else before.set(view, { axis, pos: index < chatIndex ? 0 : total, size: 0, visible: false, branchHidden: false });
      });
    }
    play(before, after, readWorkGroups(gridEl), true);
  };

  const onPointerDown = (event: PointerEvent) => {
    if (animations.length && event.target instanceof Element && event.target.closest(".dv-sash")) clear();
  };
  gridEl.addEventListener("pointerdown", onPointerDown, true);

  return { run, arrive, cancel: clear, dispose: () => { gridEl.removeEventListener("pointerdown", onPointerDown, true); clear(); } };
}
