export type TouchScrubPhase = "idle" | "arming" | "scrubbing" | "passthrough" | "cancelled";

export type TouchScrubBounds = {
  readonly top: number;
  readonly height: number;
};

export type TouchScrubState = {
  readonly phase: TouchScrubPhase;
  readonly pointerId: number | null;
  readonly startX: number;
  readonly startY: number;
  readonly lastY: number;
  readonly targetIndex: number | null;
  readonly ratio: number;
};

export type TouchScrubAction =
  | { readonly type: "down"; readonly pointerId: number; readonly clientX: number; readonly clientY: number }
  | { readonly type: "hold"; readonly pointerId: number; readonly bounds: TouchScrubBounds; readonly count: number; readonly inset: number }
  | { readonly type: "move"; readonly pointerId: number; readonly clientX: number; readonly clientY: number; readonly bounds: TouchScrubBounds; readonly count: number; readonly inset: number }
  | { readonly type: "up"; readonly pointerId: number }
  | { readonly type: "cancel"; readonly pointerId: number }
  | { readonly type: "reset" };

export type TouchScrubTransition = {
  readonly state: TouchScrubState;
  readonly commitIndex?: number;
  readonly scrollDeltaY?: number;
  readonly cancelHold?: boolean;
  readonly capture?: boolean;
  readonly release?: boolean;
};

export type TouchScrubEdge = "top" | "bottom" | undefined;
