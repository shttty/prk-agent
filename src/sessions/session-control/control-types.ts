export interface ControlActor {
  readonly sessionId: string;
  readonly main: boolean;
}

export interface ControlTarget {
  readonly ownerChain: readonly string[];
}
