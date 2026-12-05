import { BRIDGE_LIMITS } from "../protocol/bridge-limits.ts";
import type { ExtensionOutbound, ExtensionRequest } from "../protocol/outbound-types.ts";
import type { BrowserRequests } from "./connection-state.ts";

export function requestBrowser(
  requests: BrowserRequests,
  send: (frame: ExtensionOutbound) => void,
  command: ExtensionRequest,
  tabSessionId = command.type === "cdpCommand" ? command.sessionId : undefined,
): Promise<unknown> {
  if (requests.pending.size >= BRIDGE_LIMITS.pending) return Promise.reject(new Error("Too many pending browser bridge requests."));
  const id = requests.nextId++;
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => finish(new Error("Browser bridge request timed out; outcome unknown.")), BRIDGE_LIMITS.requestTimeoutMs);
    timer.unref();
    function finish(error?: Error, result?: unknown): void {
      if (!requests.pending.delete(id)) return;
      clearTimeout(timer);
      if (error) reject(error);
      else resolve(result);
    }
    requests.pending.set(id, { tabSessionId, finish });
    try { send({ ...command, id }); }
    catch (error: unknown) { finish(error instanceof Error ? error : new Error(String(error))); }
  });
}
