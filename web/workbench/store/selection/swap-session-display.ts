import type { StoreContext } from "../store-context-types.ts";
import type { CachedSessionDisplay } from "../store-types.ts";

/** Keep the last display with persisted transcript rows only. Scroll uses the existing per-session presentation. */
export function swapSessionDisplay(ctx: StoreContext, next: string): CachedSessionDisplay | null {
  const { snapshot, toolContents, extensionUiRender, turnOutline, runStage, lastSequence, cachedDisplay } = ctx.state.session;
  const cache = ctx.sessionDisplayCache;
  const selected = ctx.state.selectedSessionId;
  if (selected) {
    const length = snapshot?.messageEntryIds?.length ?? 0;
    const display = snapshot ? {
      snapshot: { ...snapshot, messages: snapshot.messages.slice(0, length) },
      toolContents, extensionUiRender, turnOutline, runStage, lastSequence,
    } : cachedDisplay;
    cache.delete(selected);
    if (display) cache.set(selected, display);
  }
  const display = cache.get(next);
  if (display) {
    cache.delete(next);
    cache.set(next, display);
  }
  for (const id of cache.keys()) {
    if (cache.size <= ctx.sessionDisplayCacheSize) break;
    cache.delete(id);
  }
  return display ?? null;
}
