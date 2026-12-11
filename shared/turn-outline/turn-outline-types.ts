export interface TurnOutlineEntry {
  readonly turn: number;
  readonly entryId: string;
  readonly prompt: string;
  readonly response: string;
}

export interface TurnOutline {
  readonly historyThrough: string | null;
  readonly turns: readonly TurnOutlineEntry[];
}
