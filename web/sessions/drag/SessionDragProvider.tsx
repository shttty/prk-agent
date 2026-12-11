import { useMemo, useState, type ReactNode } from "react";
import { SessionDragContext } from "./session-drag-context.ts";

export function SessionDragProvider({ children }: { children: ReactNode }) {
  const [sessionId, setSessionId] = useState<string | null>(null);
  const value = useMemo(() => ({ sessionId, setSessionId }), [sessionId]);
  return <SessionDragContext.Provider value={value}>{children}</SessionDragContext.Provider>;
}
