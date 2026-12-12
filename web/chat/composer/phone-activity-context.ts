import { createContext } from "react";

export type PhonePanel = "tasks" | "todo" | null;

export const PhoneActivityContext = createContext<{
  target: HTMLDivElement | null;
  panel: PhonePanel | undefined;
  select: (panel: PhonePanel) => void;
} | null>(null);
