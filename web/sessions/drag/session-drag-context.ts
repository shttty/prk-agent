import { createContext } from "react";

export const SessionDragContext = createContext<{ sessionId: string | null; setSessionId: (sessionId: string | null) => void }>({ sessionId: null, setSessionId: () => {} });
