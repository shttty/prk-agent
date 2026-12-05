import type { BrowserRequests } from "./connection-state.ts";

export function rejectBrowserRequests(requests: BrowserRequests, error: Error, tabSessionId?: string): void {
  for (const pending of requests.pending.values()) {
    if (tabSessionId === undefined || pending.tabSessionId === tabSessionId) pending.finish(error);
  }
}
