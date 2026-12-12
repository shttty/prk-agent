import type { RefObject } from "react";
import type { ChatActions } from "../../thread/chat-actions-types.ts";
import type { RevealOptions, TranscriptListHandle, ViewportRef } from "../scroll-types.ts";

export type TurnRailItem = {
  readonly turn: number;
  readonly entryId: string | null;
  readonly key: string;
  readonly prompt: string;
  readonly response: string;
  readonly loaded: boolean;
  readonly messageId?: string;
};

export type TurnJumpGuard = {
  active: boolean;
  cancel: () => void;
};

export type TurnNavigatorProps = {
  actions: ChatActions;
  source?: { sessionId: string; entryId: string };
  clearSource: (value: undefined) => void;
  viewportRef: ViewportRef;
  listRef: RefObject<TranscriptListHandle | null>;
  revealMessage: (id: string, options?: RevealOptions) => boolean;
  setFollowing: (follow: boolean) => void;
  scrollReady: boolean;
  sessionId: string | undefined;
  streamId: string | null;
  messageCount: number;
  historyRevision: number;
  turnJumpRef: RefObject<TurnJumpGuard>;
};
