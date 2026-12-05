import type { ExtensionInbound } from "../protocol/inbound-schema.ts";
import type { BrowserConnection } from "./connection-state.ts";
import { rejectBrowserRequests } from "./reject-browser-requests.ts";

export function applyExtensionMessage(browser: BrowserConnection, message: ExtensionInbound): void {
  switch (message.type) {
    case "hello":
    case "settingsUpdated":
      if (message.type === "hello") {
        const incoming = new Map(message.tabs.map((tab) => [tab.targetId, tab]));
        for (const [id, tab] of browser.tabs) {
          if (incoming.get(id)?.sessionId !== tab.sessionId) retireTab(browser, tab.sessionId);
        }
        browser.tabs.clear();
        for (const [id, tab] of incoming) browser.tabs.set(id, tab);
        browser.userAgent = message.userAgent;
      }
      browser.name = message.name ?? browser.name;
      browser.debugConsole = message.debugConsole ?? browser.debugConsole;
      break;
    case "tabAttached":
    case "tabUpdated": {
      const previous = browser.tabs.get(message.tab.targetId);
      if (previous && previous.sessionId !== message.tab.sessionId) retireTab(browser, previous.sessionId);
      browser.tabs.set(message.tab.targetId, message.tab);
      break;
    }
    case "tabDetached":
      if (browser.tabs.get(message.targetId)?.sessionId !== message.sessionId) return;
      browser.tabs.delete(message.targetId);
      retireTab(browser, message.sessionId);
      break;
    case "cdpResponse": {
      const error = message.error && Object.assign(new Error(message.error.message), { code: message.error.code });
      browser.requests.pending.get(message.id)?.finish(error, message.result);
      return;
    }
    case "cdpEvent": break;
    case "pong": return;
  }
  browser.ready?.receive(message);
}

function retireTab(browser: BrowserConnection, sessionId: string): void {
  rejectBrowserRequests(browser.requests, new Error("Bridged tab detached; request outcome unknown."), sessionId);
}
