import type { Dispatch, RefObject, SetStateAction } from "react";
import type { Presentation } from "../../workbench/session-storage/session-storage-types.ts";

/** A disclosure toggled by the reader: where it was, so the scroll can keep it there. */
export type PendingDisclosure = { node: Element; top: number; scrollTop: number };
export type ScrollIntent = { touchY: number | null; scrollbar: boolean };
export type ScrollRef<T> = { current: T };
export type ViewportRef = RefObject<HTMLDivElement | null>;
export type SetState<T> = Dispatch<SetStateAction<T>>;
/** What TranscriptList lets the chat surface do to the virtual list. */
export type TranscriptListHandle = {
  pin: () => void;
  scrollTo: (offset: number, anchor?: Element) => void;
  revealMessage: (id: string | undefined, options?: RevealOptions) => boolean;
  cancelReveal: () => void;
  beforePrepend: () => void;
};
export type RevealOptions = { offset?: number; behavior?: "auto" | "smooth" | "instant"; openDetails?: boolean; prepare?: (row: HTMLElement) => Element | Range | null; onReveal?: () => void };
export type { Presentation };
