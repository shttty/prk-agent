import { useWorkbenchStore } from "../../../workbench/subscription/use-workbench-store.ts";
import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type RefObject } from "react";
import type { ViewportRef } from "../scroll-types.ts";
import { stepTouchScrub } from "./step-touch-scrub.ts";
import { TOUCH_CLICK_SUPPRESS_MS, TOUCH_HOLD_MS } from "./touch-scrub-constants.ts";
import type { TouchScrubState } from "./touch-scrub-types.ts";
import { triggerTurnHaptic } from "./trigger-turn-haptic.ts";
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
  readonly ratio: number;
  readonly offsetY: number;
};

const EMPTY_VIEW: ScrubView = { scrubbing: false, index: null, ratio: 0, offsetY: 0 };

/** Touch-only hold-and-slide turn scrubbing with proportional long-list reach, haptics, left-swipe cancel, and scroll passthrough. */
export function useTouchScrub({
  items, navRef, viewportRef, insetPx, sessionId, streamId, setFollowing, onCommit,
}: UseTouchScrubInput) {
  const store = useWorkbenchStore();
  const [view, setView] = useState<ScrubView>(EMPTY_VIEW);
  const stateRef = useRef<TouchScrubState>(INITIAL_STATE);
  const holdTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const suppressClickUntilRef = useRef(0);
  const lastPulseRef = useRef(0);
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
    const usable = Math.max(1, bounds.height - insetPx * 2);
    setView({ scrubbing: true, index: next.targetIndex, ratio: next.ratio, offsetY: insetPx + next.ratio * usable });
  }, [insetPx]);

  const releaseCapture = useCallback((pointerId: number | null) => {
    if (pointerId === null) return;
    const nav = navRef.current;
    if (nav && nav.hasPointerCapture(pointerId)) {
      try { nav.releasePointerCapture(pointerId); } catch { /* already released */ }
    }
  }, [navRef]);

  const blurOwnedFocus = useCallback(() => {
    if (document.activeElement instanceof HTMLElement && navRef.current?.contains(document.activeElement)) {
      document.activeElement.blur();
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
  useEffect(() => {
    window.addEventListener("blur", reset);
    document.addEventListener("visibilitychange", reset);
    return () => {
      window.removeEventListener("blur", reset);
      document.removeEventListener("visibilitychange", reset);
      clearHoldTimer();
    };
  }, [clearHoldTimer, reset]);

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
        const nav = navRef.current;
        try { nav?.setPointerCapture(pointerId); } catch { return reset(); }
        if (!nav?.hasPointerCapture(pointerId)) return reset();
      }
      if (held.state.phase === "scrubbing" && held.state.targetIndex !== null) {
        const turn = itemsRef.current[held.state.targetIndex]?.turn ?? held.state.targetIndex + 1;
        triggerTurnHaptic(turn, lastPulseRef, { force: true });
      }
      syncView(held.state, bounds);
    }, TOUCH_HOLD_MS);
  }, [clearHoldTimer, insetPx, navRef, readBounds, reset, syncView]);

  const onPointerMove = useCallback((event: ReactPointerEvent<HTMLElement>) => {
    if (event.pointerType === "mouse" || stateRef.current.pointerId !== event.pointerId) return;
    const prevTarget = stateRef.current.targetIndex;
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
      const target = viewportRef.current.scrollTop - result.scrollDeltaY;
      viewportRef.current.scrollTop = target;
      store.getSnapshot().recordingEvents?.record({ kind: "write", source: "touch", target });
    }
    if (result.state.phase === "scrubbing" && result.state.targetIndex !== null && result.state.targetIndex !== prevTarget) {
      const turn = itemsRef.current[result.state.targetIndex]?.turn ?? result.state.targetIndex + 1;
      triggerTurnHaptic(turn, lastPulseRef);
    }
    syncView(result.state, bounds);
  }, [clearHoldTimer, insetPx, readBounds, releaseCapture, setFollowing, syncView, viewportRef, store]);

  const finishTouch = useCallback((event: ReactPointerEvent<HTMLElement>, type: "up" | "cancel") => {
    if (event.pointerType === "mouse" || stateRef.current.pointerId !== event.pointerId) return;
    suppressClickUntilRef.current = performance.now() + TOUCH_CLICK_SUPPRESS_MS;
    clearHoldTimer();
    const result = stepTouchScrub(stateRef.current, { type, pointerId: event.pointerId });
    stateRef.current = result.state;
    if (result.release) releaseCapture(event.pointerId);
    setView(EMPTY_VIEW);
    blurOwnedFocus();
    if (type === "up" && result.commitIndex !== undefined) {
      const target = itemsRef.current[result.commitIndex];
      if (target) onCommit(target);
    }
  }, [blurOwnedFocus, clearHoldTimer, onCommit, releaseCapture]);

  const onPointerUp = useCallback((event: ReactPointerEvent<HTMLElement>) => finishTouch(event, "up"), [finishTouch]);
  const onPointerCancel = useCallback((event: ReactPointerEvent<HTMLElement>) => finishTouch(event, "cancel"), [finishTouch]);
  const isTouchClickSuppressed = useCallback(() => performance.now() < suppressClickUntilRef.current, []);

  return {
    scrubbing: view.scrubbing,
    scrubIndex: view.index,
    scrubRatio: view.ratio,
    scrubOffsetY: view.offsetY,
    isTouchClickSuppressed,
    handlers: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel },
  };
}
