import { useContext, useState, type DragEvent } from "react";
import { SESSION_DRAG_TYPE } from "../../../sessions/drag/session-drag-constants.ts";
import { SessionDragContext } from "../../../sessions/drag/session-drag-context.ts";
import { useWorkbench } from "../../../workbench/subscription/use-workbench.ts";
import type { StoredReference } from "../../../workbench/session-storage/session-storage-types.ts";
import type { ChatActions } from "../../thread/chat-actions-types.ts";
import { attachSessionReference } from "./attach-session-reference.ts";
import { isSessionReferenceSource } from "./is-session-reference-source.ts";

type DropOptions = { actions: ChatActions; references: StoredReference[]; selectedSessionId: string; editable: boolean; uploadFiles: (files: FileList) => Promise<void> };

export function useSessionReferenceDrop({ actions, references, selectedSessionId, editable, uploadFiles }: DropOptions) {
  const { sessionId, setSessionId } = useContext(SessionDragContext);
  const source = useWorkbench((state) => sessionId ? state.sessions.get(sessionId) : undefined);
  const [over, setOver] = useState(false);
  const canDrop = editable && isSessionReferenceSource(source, selectedSessionId);
  return {
    active: canDrop && over,
    onDragOver: (event: DragEvent<HTMLTextAreaElement>) => {
      event.preventDefault();
      const { dataTransfer } = event;
      if (!dataTransfer.types.includes(SESSION_DRAG_TYPE)) return;
      dataTransfer.dropEffect = canDrop ? "copy" : "none";
      setOver(canDrop);
    },
    onDragLeave: () => setOver(false),
    onDrop: (event: DragEvent<HTMLTextAreaElement>) => {
      event.preventDefault();
      setOver(false);
      const { dataTransfer } = event;
      if (dataTransfer.types.includes(SESSION_DRAG_TYPE)) {
        setSessionId(null);
        if (canDrop && dataTransfer.getData(SESSION_DRAG_TYPE) === source.sessionId) {
          attachSessionReference(actions, references, source.sessionId, source.label);
        }
        return;
      }
      if (dataTransfer.files.length) void uploadFiles(dataTransfer.files);
    },
  };
}
