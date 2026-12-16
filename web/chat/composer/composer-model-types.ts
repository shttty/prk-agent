import type { FormEvent, KeyboardEvent, RefObject } from "react";
import type { TaskDraft } from "../../workbench/session-storage/session-storage-types.ts";
import type { StoredAttachment, StoredReference } from "../../workbench/session-storage/session-storage-types.ts";
import type { useAttachmentInput } from "./attachments/use-attachment-input.ts";
import type { ComposerCommand, ExtensionCompletion, ExtensionCompletionItem, QueueMode, ReferenceCandidateView, Setter } from "./composer-types.ts";

/** What ComposerDock hands the composer form and its menus: draft state, menu state and the handlers that change them. */
export type ComposerModel = {
  busy: boolean; cancelling: boolean; compacting: boolean; autoCompacting: boolean;
  referenceMenuOpen: boolean; sessionSearch: boolean; referenceListRef: RefObject<HTMLDivElement | null>; references: ReferenceCandidateView[];
  referenceCandidates: { loading: boolean; error: { reason?: string; text: string } | null; truncated: boolean };
  referenceIndex: number; setReferenceIndex: Setter<number>; selectReference: (reference: ReferenceCandidateView | undefined) => void;
  submitDraft: (event: FormEvent) => void; popupDismissed: boolean;
  extensionCompletion: ExtensionCompletion | null; extensionListRef: RefObject<HTMLDivElement | null>; extensionIndex: number; setExtensionIndex: Setter<number>;
  applyExtensionCompletion: (item: ExtensionCompletionItem) => Promise<void>;
  commandMenuOpen: boolean; candidateOptions: ComposerCommand[]; candidateIndex: number; selectCandidate: (command: ComposerCommand | undefined) => void;
  setCandidateIndex: Setter<number>; setHelpCommand: Setter<ComposerCommand | null>;
  plainSuggested: boolean; commandElsewhere: string | null; unknownControl: boolean; normalizedComposerText: string; plainMode: boolean; setPlainMode: Setter<boolean>;
  nextCursor: RefObject<number | undefined>;
  completeReference: RefObject<((value: StoredReference | string) => void) | null>;
  setTrigger: Setter<string>;
  attach: ReturnType<typeof useAttachmentInput>; attachments: StoredAttachment[]; attachedReferences: StoredReference[];
  status: string | undefined; connected: boolean; queueMode: QueueMode; composerText: string;
  inputChanged: (draft: TaskDraft) => void; setExtensionCursor: Setter<number>; composingRef: RefObject<boolean>; compositionEndAtRef: RefObject<number>; setComposition: Setter<boolean>;
  uploadFiles: (files: Iterable<File> | ArrayLike<File>) => Promise<void>;
  resumable: boolean; sleeping: boolean; selectedSessionId: string; uiLoading: boolean; waitingForSession: boolean;
  handleInputKeyDown: (event: KeyboardEvent<HTMLDivElement>) => void; setComposerValue: (value: unknown) => void;
  findCurrentPage: () => void; setShortcutsOpen: Setter<boolean>; hasDraft: boolean; submitting: boolean; otherQueue: QueueMode;
  /** The large multi-line editor: Enter inserts a line break, only the send button sends. */
  expanded: boolean; setExpanded: (expanded: boolean) => void;
};
