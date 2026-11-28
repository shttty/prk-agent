import { useRef } from "react";
import { ActionIcon } from "@mantine/core";

// Pointer travel (px) that turns a press on the grip into a drag.
const DRAG_THRESHOLD = 24;

type ComposerExpandGripProps = { expanded: boolean; onExpandedChange: (expanded: boolean) => void };

/**
 * The composer's top-right resize grip. Dragging up or outward past the threshold opens the large editor, down or inward
 * folds it; a tap, click or Enter/Space toggles it.
 */
export function ComposerExpandGrip({ expanded, onExpandedChange }: ComposerExpandGripProps) {
  const drag = useRef<{ x: number; y: number; dragged: boolean } | null>(null);
  return (
    <ActionIcon id="composer-expand" className="pi-composer-grip" type="button" variant="subtle" color="gray" size={22} radius="xl"
      aria-label={expanded ? "收起大屏编辑" : "展开大屏编辑"} aria-expanded={expanded} aria-controls="composer"
      // The text field keeps focus (and a phone its keyboard) while the grip is pressed.
      onMouseDown={(event) => event.preventDefault()}
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        drag.current = { x: event.clientX, y: event.clientY, dragged: false };
      }}
      onPointerUp={(event) => {
        const start = drag.current;
        if (!start) return;
        const up = start.y - event.clientY;
        const right = event.clientX - start.x;
        const outward = Math.abs(up) >= Math.abs(right) ? up : right;
        if (Math.abs(outward) < DRAG_THRESHOLD) return;
        start.dragged = true;
        onExpandedChange(outward > 0);
      }}
      onPointerCancel={() => { drag.current = null; }}
      onClick={() => {
        // A mouse drag still ends in a click; it was handled on pointerup.
        const dragged = drag.current?.dragged;
        drag.current = null;
        if (!dragged) onExpandedChange(!expanded);
      }}
    >
      <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
        <path d="M2 1.5 10.5 10 M6 1.5 10.5 6 M10 1.5 10.5 2" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" fill="none" />
      </svg>
    </ActionIcon>
  );
}
