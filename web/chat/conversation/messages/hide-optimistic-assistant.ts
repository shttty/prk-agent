type ThreadRow = {
  readonly role?: string;
  readonly status?: { readonly type?: string };
  readonly metadata?: {
    readonly isOptimistic?: boolean;
    readonly custom?: Readonly<Record<string, unknown>>;
  };
};

/**
 * assistant-ui appends an empty optimistic running assistant whenever the thread is busy and its last
 * row is not an assistant. Suppress it when a real assistant turn is already running, or when the tail
 * row is an unaccepted local send (sending/failed/unknown) so a waiting indicator never attaches to a failed bubble.
 */
export function hideOptimisticAssistant(message: ThreadRow | undefined, rows: readonly ThreadRow[]): boolean {
  if (!message?.metadata?.isOptimistic) return false;
  if (rows.some((item) => item.role === "assistant" && !item.metadata?.isOptimistic && item.status?.type === "running")) {
    return true;
  }
  for (let index = rows.length - 1; index >= 0; index -= 1) {
    const item = rows[index];
    if (!item || item.metadata?.isOptimistic) continue;
    const sendState = item.metadata?.custom?.sendState;
    return typeof sendState === "string" && sendState.length > 0;
  }
  return false;
}
