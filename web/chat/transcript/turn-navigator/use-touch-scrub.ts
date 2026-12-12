import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type RefObject } from "react";
import type { ViewportRef } from "../scroll-types.ts";
import { stepTouchScrub } from "./step-touch-scrub.ts";
import { TOUCH_CLICK_SUPPRESS_MS, TOUCH_HOLD_MS } from "./touch-scrub-constants.ts";
import type { TouchScrubEdge, TouchScrubState } from "./touch-scrub-types.ts";
import type { TurnRailItem } from "./turn-navigator-types.ts";

const INITIAL_STATE: TouchScrubState = {
  phase: "idle",
  pointerId: null,
  startX: 0,
  startY: 0,
  lastY: 0,
  targetIndex: null,
  ratio: 0,
};

type UseTouchScrubInput = {
  readonly items: readonly TurnRailItem[];
  readonly navRef: RefObject<HTMLElement | null>;
  readonly viewportRef: ViewportRef;
  readonly insetPx: number;
  readonly sessionId: string | undefined;
  readonly streamId: string | null;
  readonly setFollowing: (follow: boolean) => void;
  readonly onCommit: (item: TurnRailItem) => void;
};

type ScrubView = {
  readonly scrubbing: boolean;
  readonly index: number | null;
  readonly offsetY: number;
  readonly edge: TouchScrubEdge;
};

const EMPTY_VIEW: ScrubView = { scrubbing: false, index: null, offsetY: 0, edge: undefined };

/** Touch-only hold-and-slide turn scrubbing with proportional long-list reach, left-swipe cancel, and scroll passthrough. */
export function useTouchScrub({
  items, navRef, viewportRef, insetPx, sessionId, streamId, setFollowing, onCommit,
}: UseTouchScrubInput) {
  const [view, setView] = useState<ScrubView>(EMPTY_VIEW);
  const stateRef = useRef<TouchScrubState>(INITIAL_STATE);
  const holdTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const suppressClickUntilRef = useRef(0);
  const itemsRef = useRef(items);
  itemsRef.current = items;

  const clearHoldTimer = useCallback(() => {
    if (holdTimerRef.current !== null) {
      clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
  }, []);

  const readBounds = useCallback(() => {
    const rect = navRef.current?.getBoundingClientRect();
    return rect ? { top: rect.top, height: rect.height } : { top: 0, height: 0 };
  }, [navRef]);

  const syncView = useCallback((next: TouchScrubState, bounds: { top: number; height: number }) => {
    if (next.phase !== "scrubbing" || next.targetIndex === null) {
      setView(EMPTY_VIEW);
      return;
    }
    const height = bounds.height;
    const usable = Math.max(1, height - insetPx * 2);
    const offsetY = insetPx + next.ratio * usable;
    const edge: TouchScrubEdge = height >= 160 && offsetY < 36 ? "top" : height >= 160 && offsetY > height - 36 ? "bottom" : undefined;
    setView({ scrubbing: true, index: next.targetIndex, offsetY, edge });
  }, [insetPx]);

  const releaseCapture = useCallback((pointerId: number | null) => {
    if (pointerId === null) return;
    const nav = navRef.current;
    if (nav && nav.hasPointerCapture(pointerId)) {
      try { nav.releasePointerCapture(pointerId); } catch { /* already released */ }
    }
  }, [navRef]);

  const reset = useCallback(() => {
    const prevPointer = stateRef.current.pointerId;
    clearHoldTimer();
    const result = stepTouchScrub(stateRef.current, { type: "reset" });
    stateRef.current = result.state;
    if (result.release) releaseCapture(prevPointer);
    setView(EMPTY_VIEW);
  }, [clearHoldTimer, releaseCapture]);

  useEffect(() => { reset(); }, [sessionId, streamId, reset]);
  useEffect(() => () => { clearHoldTimer(); }, [clearHoldTimer]);

  // Prevent browser native pan only once scrubbing or vertical passthrough has claimed the gesture;
  // during arming or horizontal cancel, native scrolling and system edge-back remain unblocked.
  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return undefined;
    const onTouchMove = (event: TouchEvent) => {
      const phase = stateRef.current.phase;
      if (phase === "scrubbing" || phase === "passthrough") event.preventDefault();
    };
    nav.addEventListener("touchmove", onTouchMove, { passive: false, capture: true });
    return () => nav.removeEventListener("touchmove", onTouchMove, { capture: true });
  }, [navRef, items.length]);

  const onPointerDown = useCallback((event: ReactPointerEvent<HTMLElement>) => {
    if (event.pointerType === "mouse" || !event.isPrimary) return;
    suppressClickUntilRef.current = performance.now() + TOUCH_CLICK_SUPPRESS_MS;
    clearHoldTimer();
    const pointerId = event.pointerId;
    const result = stepTouchScrub(stateRef.current, {
      type: "down",
      pointerId,
      clientX: event.clientX,
      clientY: event.clientY,
    });
    stateRef.current = result.state;
    setView(EMPTY_VIEW);
    holdTimerRef.current = setTimeout(() => {
      holdTimerRef.current = null;
      const bounds = readBounds();
      const held = stepTouchScrub(stateRef.current, {
        type: "hold",
        pointerId,
        bounds,
        count: itemsRef.current.length,
        inset: insetPx,
      });
      stateRef.current = held.state;
      if (held.capture) {
        try { navRef.current?.setPointerCapture(pointerId); } catch { /* synthetic or ended pointer */ }
      }
      syncView(held.state, bounds);
    }, TOUCH_HOLD_MS);
  }, [clearHoldTimer, insetPx, navRef, readBounds, syncView]);

  const onPointerMove = useCallback((event: ReactPointerEvent<HTMLElement>) => {
    if (event.pointerType === "mouse" || stateRef.current.pointerId !== event.pointerId) return;
    const bounds = readBounds();
    const result = stepTouchScrub(stateRef.current, {
      type: "move",
      pointerId: event.pointerId,
      clientX: event.clientX,
      clientY: event.clientY,
      bounds,
      count: itemsRef.current.length,
      inset: insetPx,
    });
    stateRef.current = result.state;
    if (result.cancelHold) clearHoldTimer();
    if (result.release) releaseCapture(event.pointerId);
    if (result.scrollDeltaY !== undefined && viewportRef.current) {
      if (result.scrollDeltaY > 0) setFollowing(false);
      viewportRef.current.scrollTop -= result.scrollDeltaY;
    }
    syncView(result.state, bounds);
  }, [clearHoldTimer, insetPx, readBounds, releaseCapture, setFollowing, syncView, viewportRef]);

  const onPointerUp = useCallback((event: ReactPointerEvent<HTMLElement>) => {
    if (event.pointerType === "mouse" || stateRef.current.pointerId !== event.pointerId) return;
    suppressClickUntilRef.current = performance.now() + TOUCH_CLICK_SUPPRESS_MS;
    clearHoldTimer();
    const result = stepTouchScrub(stateRef.current, { type: "up", pointerId: event.pointerId });
    stateRef.current = result.state;
    if (result.release) releaseCapture(event.pointerId);
    setView(EMPTY_VIEW);
    if (document.activeElement instanceof HTMLElement && navRef.current?.contains(document.activeElement)) {
      document.activeElement.blur();
    }
    if (result.commitIndex !== undefined) {
      const target = itemsRef.current[result.commitIndex];
      if (target) onCommit(target);
    }
  }, [clearHoldTimer, navRef, onCommit, releaseCapture]);

  const onPointerCancel = useCallback((event: ReactPointerEvent<HTMLElement>) => {
    if (event.pointerType === "mouse" || stateRef.current.pointerId !== event.pointerId) return;
    suppressClickUntilRef.current = performance.now() + TOUCH_CLICK_SUPPRESS_MS;
    clearHoldTimer();
    const result = stepTouchScrub(stateRef.current, { type: "cancel", pointerId: event.pointerId });
    stateRef.current = result.state;
    if (result.release) releaseCapture(event.pointerId);
    setView(EMPTY_VIEW);
    if (document.activeElement instanceof HTMLElement && navRef.current?.contains(document.activeElement)) {
      document.activeElement.blur();
    }
  }, [clearHoldTimer, navRef, releaseCapture]);

  const isTouchClickSuppressed = useCallback(() => performance.now() < suppressClickUntilRef.current, []);

  return {
    scrubbing: view.scrubbing,
    scrubIndex: view.index,
    scrubOffsetY: view.offsetY,
    scrubEdge: view.edge,
    isTouchClickSuppressed,
    handlers: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel },
  };
}
