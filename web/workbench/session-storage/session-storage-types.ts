/**
 * A composer file streamed to the session target's upload library. `loaded` counts uploaded bytes; `path` is set once the
 * target stored it, `error` when the upload failed. Only uploaded entries are kept across reloads.
 */
export type StoredAttachment = { id: string; name: string; type: string; size: number; loaded: number; path?: string; error?: string };

/** One `@` reference of the composer: a target file or session mention, strings only. */
export type StoredReference = { type: string; source: string; target?: string; targetIdentity?: string; sessionId?: string; path?: string; name?: string; text?: string };

/** Where the transcript was scrolled to: the row at the viewport top and the offset into it. */
export type PresentationAnchor = { index: number; key: string; role: string; text: string; offset: number };

export type Presentation = { scrollTop: number; anchor: PresentationAnchor | null; atEnd?: boolean; openedTools: string[] };

/** Browser-only receipt. The Gateway remains authoritative for whether a send was admitted. */
export type SavedSend = {
  status: "unknown" | "failed";
  text: string;
  streamId: string | null;
  error?: string;
  unconfirmable?: true;
  optimistic?: { sentAt: number; attachments: StoredAttachment[]; references: StoredReference[]; mode: "plain" | "auto" };
};

export type RestoredQueueCount = [operationId: string, count: number];
export type SavedSendEntry = [requestId: string, send: SavedSend];

/** Everything the page keeps per session across reloads. */
export type SavedSessionState = {
  draft: string;
  scrollTop: number;
  presentation: Presentation;
  attachments: StoredAttachment[];
  references: StoredReference[];
  restoredQueueCounts: RestoredQueueCount[];
  sendReceipts: SavedSendEntry[];
};

/** Fields a caller replaces; the rest are read back from what was saved. Values are sanitized on the way in. */
export type SavedSessionChanges = {
  draft?: string;
  scrollTop?: number;
  presentation?: Presentation | null;
  attachments?: readonly StoredAttachment[];
  references?: readonly StoredReference[];
  restoredQueueCounts?: readonly RestoredQueueCount[];
  sendReceipts?: readonly SavedSendEntry[];
};

export type StorageContext = {
  apiRoot: string;
  onStorageFailure: ((message: string) => void) | undefined;
  storageNamespace: string;
  /** Parsed values by key: what sessionStorage cannot hold (private mode) still lasts for this page. */
  memoryStorage: Map<string, unknown>;
  selectedStorageKey: string;
  storageWarningShown: boolean;
};

export type SessionStorage = {
  sessionState: (sessionId: string) => SavedSessionState;
  persistSession: (sessionId: string, changes?: SavedSessionChanges) => void;
  persistSelectedSession: (sessionId: string) => void;
  rememberedSession: () => { sessionId: string } | null;
  forgetSession: (sessionId: string) => void;
  normalizePresentation: (value: unknown, fallbackTop?: number) => Presentation;
};
