import type { DragEvent } from "react";
import type { SessionRow } from "../../workbench/store/store-types.ts";
import { SESSION_DRAG_TYPE } from "../drag/session-drag-constants.ts";
import type { SessionDrag } from "./sidebar-types.ts";

export function sessionDragHandlers(sessionRow: SessionRow, drag: SessionDrag | null) {
  if (!drag || sessionRow.state === "closing") return { onDragStart: undefined, onDragEnd: undefined };
  return {
    onDragStart: (event: DragEvent) => {
      event.stopPropagation();
      event.dataTransfer.effectAllowed = "copyMove";
      event.dataTransfer.setData(SESSION_DRAG_TYPE, sessionRow.sessionId);
      event.dataTransfer.setData("text/plain", sessionRow.sessionId);
      drag.onStart(sessionRow);
    },
    onDragEnd: (event: DragEvent) => {
      event.stopPropagation();
      drag.onEnd();
    },
  };
}
