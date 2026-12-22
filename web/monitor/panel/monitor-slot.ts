import { createContext } from "react";

/** The active thread projects its activity rows or compact counts into the current slot. */
export const MonitorSlot = createContext<{ host: HTMLDivElement; afterClose: (next: () => void) => void } | null>(null);
