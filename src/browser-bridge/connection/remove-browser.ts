import type { BrowserBridgeState } from "../bridge-state.ts";
import type { BrowserConnection } from "./connection-state.ts";
import { rejectBrowserRequests } from "./reject-browser-requests.ts";

export function removeBrowser(state: BrowserBridgeState, browser: BrowserConnection, reason: string): void {
  if (!state.browsers.delete(browser.id)) return;
  clearInterval(browser.heartbeat);
  clearTimeout(browser.liveness);
  rejectBrowserRequests(browser.requests, new Error(`Browser bridge ${reason}; request outcome unknown.`));
  browser.tabs.clear();
  if (browser.attaching) {
    const retiring = browser.attaching.then((endpoint) => endpoint?.close());
    state.retiring.add(retiring);
    void retiring.then(
      () => state.retiring.delete(retiring),
      (error: unknown) => {
        state.retiring.delete(retiring);
        console.error(`[${new Date().toISOString()}] Browser bridge ${browser.id} endpoint close failed:`, error);
      },
    );
  }
  console.info(`[${new Date().toISOString()}] Browser bridge ${browser.id} ${reason}.`);
}
