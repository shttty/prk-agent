import type { BridgeBrowser, ExtensionInbound } from "../bridge-types.ts";
import type { CdpCommand, CdpSend } from "./cdp-types.ts";
import { dispatchBrowserCommand } from "./dispatch-browser-command.ts";
import { assembleTargetSubscriptions } from "./targets/assemble-target-subscriptions.ts";

export function assembleCdpSession(browser: BridgeBrowser, send: CdpSend) {
  const targets = assembleTargetSubscriptions(browser.tabs, send);
  return {
    async dispatch({ id, method, params, sessionId }: CdpCommand): Promise<void> {
      const correlation = sessionId === undefined ? { id } : { id, sessionId };
      try {
        const result = sessionId === undefined
          ? await dispatchBrowserCommand(browser, targets, method, params)
          : await browser.request({ type: "cdpCommand", sessionId, method, params });
        send({ ...correlation, result: result === undefined ? {} : result });
      } catch (error: unknown) {
        const code = error instanceof Error && "code" in error && typeof error.code === "number" ? error.code : -32000;
        const message = error instanceof Error ? error.message : String(error);
        send({ ...correlation, error: { code, message } });
      }
    },
    receive(message: ExtensionInbound): void {
      switch (message.type) {
        case "cdpEvent": {
          const { sessionId, method, params } = message;
          send({ sessionId, method, params });
          break;
        }
        case "hello":
        case "tabAttached":
        case "tabUpdated":
        case "tabDetached": targets.sync(); break;
      }
    },
  };
}
