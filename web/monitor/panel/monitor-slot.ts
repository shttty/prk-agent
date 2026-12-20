import { createContext } from "react";

/** Only the overview offers a slot for the active thread’s recent activity. */
export const MonitorSlot = createContext<{ host: HTMLDivElement; afterClose: (next: () => void) => void } | null>(null);
