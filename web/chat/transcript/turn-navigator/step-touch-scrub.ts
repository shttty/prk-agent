import { TOUCH_CANCEL_LEFT_PX, TOUCH_MOVE_SLOP_PX } from "./touch-scrub-constants.ts";
import type { TouchScrubAction, TouchScrubBounds, TouchScrubState, TouchScrubTransition } from "./touch-scrub-types.ts";

const IDLE: TouchScrubState = {
  phase: "idle",
  pointerId: null,
  startX: 0,
  startY: 0,
  lastY: 0,
  targetIndex: null,
  ratio: 0,
};

/** Pure state machine for touch hold-to-scrub navigation, vertical scroll passthrough, and left-swipe cancel. */
export function stepTouchScrub(state: TouchScrubState, action: TouchScrubAction): TouchScrubTransition {
  if (action.type === "reset") {
    return { state: IDLE, cancelHold: true, release: state.phase === "scrubbing" };
  }
  if (action.type === "down") {
    return {
      state: {
        phase: "arming",
        pointerId: action.pointerId,
        startX: action.clientX,
        startY: action.clientY,
        lastY: action.clientY,
        targetIndex: null,
        ratio: 0,
      },
      cancelHold: true,
    };
  }
  if (state.pointerId !== action.pointerId) return { state };

  if (action.type === "hold") {
    if (state.phase !== "arming" || action.count < 2) return { state };
    const { index, ratio } = mapVerticalPosition(state.lastY, action.bounds, action.count, action.inset);
    return {
      state: { ...state, phase: "scrubbing", targetIndex: index, ratio },
      capture: true,
    };
  }

  if (action.type === "move") {
    if (state.phase === "arming") {
      const dx = action.clientX - state.startX;
      const dy = action.clientY - state.startY;
      if (Math.abs(dx) < TOUCH_MOVE_SLOP_PX && Math.abs(dy) < TOUCH_MOVE_SLOP_PX) {
        return { state: { ...state, lastY: action.clientY } };
      }
      if (Math.abs(dy) >= Math.abs(dx)) {
        return {
          state: { ...state, phase: "passthrough", lastY: action.clientY, targetIndex: null },
          scrollDeltaY: action.clientY - state.lastY,
          cancelHold: true,
        };
      }
      return {
        state: { ...state, phase: "cancelled", lastY: action.clientY, targetIndex: null },
        cancelHold: true,
      };
    }
    if (state.phase === "passthrough") {
      return {
        state: { ...state, lastY: action.clientY },
        scrollDeltaY: action.clientY - state.lastY,
      };
    }
    if (state.phase === "scrubbing") {
      if (state.startX - action.clientX >= TOUCH_CANCEL_LEFT_PX) {
        return {
          state: { ...state, phase: "cancelled", targetIndex: null, lastY: action.clientY },
          release: true,
        };
      }
      if (action.count < 2) return { state: IDLE, release: true };
      const { index, ratio } = mapVerticalPosition(action.clientY, action.bounds, action.count, action.inset);
      return { state: { ...state, lastY: action.clientY, targetIndex: index, ratio } };
    }
    return { state };
  }

  if (action.type === "up") {
    const commitIndex = state.phase === "scrubbing" && state.targetIndex !== null ? state.targetIndex : undefined;
    return {
      state: IDLE,
      ...(commitIndex !== undefined ? { commitIndex } : {}),
      cancelHold: true,
      release: state.phase === "scrubbing",
    };
  }

  return { state: IDLE, cancelHold: true, release: state.phase === "scrubbing" };
}

function mapVerticalPosition(
  clientY: number,
  bounds: TouchScrubBounds,
  count: number,
  inset: number,
): { index: number; ratio: number } {
  const safeInset = Math.min(inset, bounds.height / 2);
  const span = Math.max(1, bounds.height - safeInset * 2);
  const raw = (clientY - (bounds.top + safeInset)) / span;
  const ratio = Math.max(0, Math.min(1, raw));
  const index = Math.round(ratio * (count - 1));
  return { index, ratio };
}
