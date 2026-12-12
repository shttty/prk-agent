/** Offset in the draft, counting UTF-16 units and one position per preceding object. */
export type TaskPart = {
  type: string; source: string; offset?: number;
  sessionId?: string; entryId?: string; target?: string; path?: string; name?: string; text?: string;
};
