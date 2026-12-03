export interface EntryRecord {
  readonly entryId: string;
  readonly kind: string;
  readonly label: string;
  readonly sessionId: string | null;
  readonly lastSeenAt: string;
}

export interface EntryCheckIn {
  readonly entryId: string;
  readonly kind: string;
  readonly label?: string;
}

export interface EntryChangedEvent {
  readonly type: "entry_changed";
  readonly timestamp: string;
  readonly details: EntryRecord;
  readonly sessionId?: never;
}

export interface EntryMessage {
  readonly entryId: string;
  readonly sessionId: string;
  readonly label: string;
  readonly text: string;
}
