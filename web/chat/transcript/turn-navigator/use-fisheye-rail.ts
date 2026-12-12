import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent, type RefObject } from "react";
import { prefersReducedMotion } from "../../../design-system/motion/prefers-reduced-motion.ts";
import { computeFisheyeLayout } from "./compute-fisheye-layout.ts";
import { RAIL_INSET_PX } from "./fisheye-constants.ts";
import type { TurnRailItem } from "./turn-navigator-types.ts";

const FADE_PX = 20;

type UseFisheyeRailInput = {
  readonly items: readonly TurnRailItem[];
  readonly activeTurn: number | null;
  readonly scrollerRef: RefObject<HTMLDivElement | null>;
  readonly sessionId: string | undefined;
  readonly streamId: string | null;
  readonly scrubbing: boolean;
  readonly scrubIndex: number | null;
  readonly scrubRatio: number;
  readonly scrubOffsetY: number;
};

/** Manage rail scroll/resize state, stationary-safe hover anchoring, keyboard focus, and unified fisheye layout. */
export function useFisheyeRail({
  items, activeTurn, scrollerRef, sessionId, streamId, scrubbing, scrubIndex, scrubRatio, scrubOffsetY,
}: UseFisheyeRailInput) {
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const [focusIndex, setFocusIndex] = useState<number | null>(null);
  const [scrollOffset, setScrollOffset] = useState(0);
  const [viewHeight, setViewHeight] = useState(0);
  const pointerInsideRef = useRef(false);
  const lastClientYRef = useRef<number | null>(null);
  const programmaticScrollRef = useRef<number | null>(null);
  const pendingAnchorRef = useRef<{ index: number; screenCenterY: number } | null>(null);
  const pendingFocusTurnRef = useRef<number | null>(null);
  const lastFollowedRef = useRef<{ index: number; count: number; height: number } | null>(null);

  const activeIndex = useMemo(
    () => (activeTurn === null ? undefined : items.findIndex((item) => item.turn === activeTurn)),
    [activeTurn, items],
  );
  const validHover = hoverIndex !== null && hoverIndex < items.length ? hoverIndex : null;
  const validFocus = focusIndex !== null && focusIndex < items.length ? focusIndex : null;
  const shownIndex = scrubbing && scrubIndex !== null ? scrubIndex : validHover ?? validFocus;
  const engaged = shownIndex !== null;
  const focalPosition = scrubbing && scrubIndex !== null && items.length > 1
    ? scrubRatio * (items.length - 1)
    : shownIndex;

  const layout = useMemo(
    () => computeFisheyeLayout(items.length, focalPosition, RAIL_INSET_PX),
    [focalPosition, items.length],
  );

  const syncScrollTop = useCallback((next: number, behavior: ScrollBehavior = "instant") => {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    const maxScroll = Math.max(0, layout.totalSize - scroller.clientHeight);
    const clamped = Math.max(0, Math.min(maxScroll, next));
    if (Math.abs(scroller.scrollTop - clamped) <= 0.5) return;
    programmaticScrollRef.current = clamped;
    scroller.scrollTo({ top: clamped, behavior });
    if (behavior === "instant") setScrollOffset(clamped);
  }, [layout.totalSize, scrollerRef]);

  const mounted = items.length >= 2;
  useLayoutEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller || !mounted) return undefined;
    const measure = () => {
      setViewHeight(scroller.clientHeight);
      setScrollOffset(scroller.scrollTop);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(scroller);
    return () => observer.disconnect();
  }, [mounted, scrollerRef]);

  // Preserve visual screen position of the newly hovered bar before paint so stationary pointers never jitter.
  useLayoutEffect(() => {
    const anchor = pendingAnchorRef.current;
    const scroller = scrollerRef.current;
    if (!anchor || !scroller || scrubbing) return;
    pendingAnchorRef.current = null;
    if (layout.totalSize <= scroller.clientHeight) return;
    const rect = scroller.getBoundingClientRect();
    syncScrollTop(rect.top + layout.itemCenter(anchor.index) - anchor.screenCenterY, "instant");
  }, [layout, scrubbing, scrollerRef, syncScrollTop]);

  // Keep the scrubbed focal tick locked right beside the finger across long sessions.
  useLayoutEffect(() => {
    if (!scrubbing || scrubIndex === null) return;
    const center = layout.focalCenter();
    if (center !== undefined) syncScrollTop(center - scrubOffsetY, "instant");
  }, [layout, scrubIndex, scrubOffsetY, scrubbing, syncScrollTop]);

  // Keep keyboard-focused turns mounted, scrolled into view, and synchronously focused on commit.
  useLayoutEffect(() => {
    const turn = pendingFocusTurnRef.current;
    const scroller = scrollerRef.current;
    if (turn === null || !scroller || validFocus === null) return;
    pendingFocusTurnRef.current = null;
    const top = layout.itemTop(validFocus);
    const bottom = top + layout.itemHeight(validFocus);
    const height = scroller.clientHeight;
    if (top - FADE_PX < scroller.scrollTop) syncScrollTop(top - FADE_PX, "instant");
    else if (bottom + FADE_PX > scroller.scrollTop + height) syncScrollTop(bottom + FADE_PX - height, "instant");
    scroller.querySelector<HTMLButtonElement>(`[data-turn="${turn}"]`)?.focus({ preventScroll: true });
  }, [layout, scrollerRef, syncScrollTop, validFocus]);

  // Gently keep the active transcript turn visible in the rail while idle.
  useEffect(() => {
    if (viewHeight <= 0 || activeIndex === undefined || activeIndex < 0 || pointerInsideRef.current || engaged) return;
    const prev = lastFollowedRef.current;
    if (prev?.index === activeIndex && prev.count === items.length && prev.height === viewHeight) return;
    lastFollowedRef.current = { index: activeIndex, count: items.length, height: viewHeight };
    const scroller = scrollerRef.current;
    if (!scroller) return;
    const top = layout.itemTop(activeIndex);
    const bottom = top + layout.itemHeight(activeIndex);
    const behavior: ScrollBehavior = prev?.count === items.length && prev.height === viewHeight && !prefersReducedMotion() ? "smooth" : "instant";
    if (top - FADE_PX < scroller.scrollTop) syncScrollTop(top - FADE_PX, behavior);
    else if (bottom + FADE_PX > scroller.scrollTop + viewHeight) syncScrollTop(bottom + FADE_PX - viewHeight, behavior);
  }, [activeIndex, engaged, items.length, layout, scrollerRef, syncScrollTop, viewHeight]);

  useEffect(() => {
    setHoverIndex(null);
    setFocusIndex(null);
    pendingAnchorRef.current = null;
    pendingFocusTurnRef.current = null;
    lastFollowedRef.current = null;
  }, [sessionId, streamId]);

  const handleMouseMove = useCallback((event: ReactPointerEvent<HTMLElement>) => {
    const scroller = scrollerRef.current;
    if (!scroller || items.length < 2) return;
    pointerInsideRef.current = true;
    lastClientYRef.current = event.clientY;
    const rect = scroller.getBoundingClientRect();
    const hit = layout.hitIndex(scroller.scrollTop + (event.clientY - rect.top));
    if (hit === validHover) return;
    pendingAnchorRef.current = { index: hit, screenCenterY: rect.top + layout.itemCenter(hit) - scroller.scrollTop };
    setFocusIndex(null);
    setHoverIndex(hit);
  }, [items.length, layout, scrollerRef, validHover]);

  const handleMouseLeave = useCallback(() => {
    pointerInsideRef.current = false;
    lastClientYRef.current = null;
    pendingAnchorRef.current = null;
    setHoverIndex(null);
  }, []);

  const handleScroll = useCallback(() => {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    const next = scroller.scrollTop;
    setScrollOffset(next);
    if (programmaticScrollRef.current !== null && Math.abs(next - programmaticScrollRef.current) < 1.5) {
      programmaticScrollRef.current = null;
      return;
    }
    programmaticScrollRef.current = null;
    if (!pointerInsideRef.current || lastClientYRef.current === null || scrubbing) return;
    const rect = scroller.getBoundingClientRect();
    const hit = layout.hitIndex(next + (lastClientYRef.current - rect.top));
    if (hit !== validHover) {
      pendingAnchorRef.current = null;
      setHoverIndex(hit);
    }
  }, [layout, scrubbing, scrollerRef, validHover]);

  const handleKeyNavigate = useCallback((index: number, event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === "Escape") {
      setHoverIndex(null);
      setFocusIndex(null);
      event.currentTarget.blur();
      return;
    }
    let next: number | null = null;
    if (event.key === "ArrowDown") next = Math.min(items.length - 1, index + 1);
    else if (event.key === "ArrowUp") next = Math.max(0, index - 1);
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = items.length - 1;
    if (next === null || next === index) return;
    event.preventDefault();
    const target = items[next];
    if (!target) return;
    pendingFocusTurnRef.current = target.turn;
    setHoverIndex(null);
    setFocusIndex(next);
  }, [items]);

  return {
    layout,
    engaged,
    shownIndex,
    scrollOffset,
    viewHeight,
    setFocusIndex,
    handleMouseMove,
    handleMouseLeave,
    handleScroll,
    handleKeyNavigate,
  };
}
