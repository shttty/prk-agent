import type { KeyboardEvent, PointerEvent } from "react";
import "./splitter.css";
import { useRef } from "react";

type Axis = "x" | "y";

/** Pointer and keyboard handlers for a resize handle (a drag handle is one of the documented positioned exceptions):
 * `size` is the fitted length; only a real change to it should replace a wider saved preference. */
export function useSplitter(axis: Axis, size: number, setSize: (value: number) => void, clamp: (value: number) => number, { invert = false } = {}) {
  const sign = invert ? -1 : 1;
  const drag = useRef<{ start: number; size: number } | null>(null);
  const position = (event: PointerEvent) => (axis === "x" ? event.clientX : event.clientY);
  const onPointerDown = (event: PointerEvent<HTMLElement>) => {
    if (event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    event.currentTarget.dataset.dragging = "true";
    drag.current = { start: position(event), size };
  };
  const resize = (value: number) => {
    const fitted = clamp(value);
    if (fitted !== size) setSize(fitted);
  };
  const onPointerMove = (event: PointerEvent<HTMLElement>) => {
    if (!drag.current || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
    resize(drag.current.size + sign * (drag.current.start - position(event)));
  };
  const onLostPointerCapture = (event: PointerEvent<HTMLElement>) => {
    delete event.currentTarget.dataset.dragging;
    drag.current = null;
  };
  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    const step = event.shiftKey ? 64 : 16;
    const grow: Record<string, number> = axis === "x" ? { ArrowLeft: step, ArrowRight: -step } : { ArrowUp: step, ArrowDown: -step };
    const change = grow[event.key];
    if (change === undefined) return;
    event.preventDefault();
    resize(size + sign * change);
  };
  return {
    onPointerDown, onPointerMove, onPointerUp: onPointerMove, onLostPointerCapture, onKeyDown, tabIndex: 0, role: "separator",
    "aria-orientation": axis === "x" ? "vertical" as const : "horizontal" as const,
    "aria-valuenow": size, "aria-valuemin": clamp(-Infinity), "aria-valuemax": clamp(Infinity),
  };
}
