import type { QuoteReference } from "../references/quote-source.ts";
import type { MessageStatus } from "../conversation/conversation-types.ts";
import type { ChatActions } from "../thread/chat-actions-types.ts";
import type { KernelImageLoader } from "./tool-calls/kernel-cell/kernel-image-types.ts";

export type TurnFoldMode = "segmented" | "whole";
export type TranscriptDisplay = { turnFoldMode: TurnFoldMode; foldInterimText: boolean; showThinking: boolean; streamOutput: boolean; showImages: boolean; expandTools: boolean; expandThinking: boolean };

/** What transcript components read from the workbench through PresentationContext. */
export type PresentationValue = {
  actions: ChatActions;
  preserveDisclosure: (node: Element | null, top?: number) => void;
  revealSource: (sessionId: string, entryId?: string, reference?: QuoteReference) => Promise<void>;
  sessionId: string | null;
  target?: string;
  openedTools?: string[];
  showImages?: boolean;
  streamId: string | null;
  loadKernelImage: KernelImageLoader | null;
  presentationRevision: number;
  transcriptDisplay: TranscriptDisplay;
  expandTools: boolean;
  expandThinking: boolean;
};

export type { MessageStatus };
