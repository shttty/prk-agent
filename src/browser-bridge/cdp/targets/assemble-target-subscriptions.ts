import type { BridgeTabInfo } from "../../bridge-types.ts";
import type { CdpSend } from "../cdp-types.ts";
import { CdpError } from "../cdp-types.ts";
import { describeTarget } from "./describe-target.ts";

export function assembleTargetSubscriptions(tabs: ReadonlyMap<string, BridgeTabInfo>, send: CdpSend) {
  // These maps describe what this CDP client was told, never which tabs exist in the browser.
  const discovered = new Map<string, BridgeTabInfo>();
  const attached = new Map<string, { sessionId: string; automatic: boolean }>();
  const explicitlyDetached = new Set<string>();
  let discovering = false;
  let autoAttaching = false;

  return {
    describe(tab: BridgeTabInfo) { return describeTarget(tab, attached.has(tab.targetId)); },
    discover(enabled: boolean) {
      discovering = enabled;
      if (enabled) sync();
      else discovered.clear();
    },
    autoAttach(enabled: boolean) {
      if (enabled === autoAttaching) return;
      autoAttaching = enabled;
      if (enabled) for (const tab of tabs.values()) attach(tab, true);
      else for (const [id, route] of attached) if (route.automatic) detach(id, route.sessionId);
    },
    attach(tab: BridgeTabInfo) { return attach(tab, false); },
    detach(sessionId: string | undefined, targetId: string | undefined) {
      const id = sessionId === undefined ? targetId : [...attached].find(([, route]) => route.sessionId === sessionId)?.[0];
      const route = id === undefined ? undefined : attached.get(id);
      if (id === undefined || !route) throw new CdpError("No attached target for this CDP client.", -32001);
      detach(id, route.sessionId);
    },
    sync,
  };

  function sync(): void {
    for (const [id, route] of attached) {
      if (tabs.get(id)?.sessionId !== route.sessionId) detach(id, route.sessionId);
    }
    for (const [id, previous] of discovered) {
      if (tabs.get(id)?.sessionId === previous.sessionId) continue;
      discovered.delete(id);
      event("Target.targetDestroyed", { targetId: id });
    }
    for (const tab of tabs.values()) {
      const previous = discovered.get(tab.targetId);
      if (discovering) {
        discovered.set(tab.targetId, tab);
        if (!previous) event("Target.targetCreated", { targetInfo: describeTarget(tab, attached.has(tab.targetId)) });
        else if (previous.url !== tab.url || previous.title !== tab.title) {
          event("Target.targetInfoChanged", { targetInfo: describeTarget(tab, attached.has(tab.targetId)) });
        }
      }
      // An explicit detach stays detached until a new target appears or auto-attach is re-enabled.
      if (autoAttaching && !attached.has(tab.targetId) && !explicitlyDetached.has(tab.sessionId)) attach(tab, true);
    }
    for (const sessionId of explicitlyDetached) {
      if (![...tabs.values()].some((tab) => tab.sessionId === sessionId)) explicitlyDetached.delete(sessionId);
    }
  }

  function attach(tab: BridgeTabInfo, automatic: boolean): { sessionId: string } {
    if (!attached.has(tab.targetId)) {
      explicitlyDetached.delete(tab.sessionId);
      attached.set(tab.targetId, { sessionId: tab.sessionId, automatic });
      event("Target.attachedToTarget", { sessionId: tab.sessionId, targetInfo: describeTarget(tab, true), waitingForDebugger: false });
    }
    return { sessionId: tab.sessionId };
  }

  function detach(targetId: string, sessionId: string): void {
    attached.delete(targetId);
    if (tabs.get(targetId)?.sessionId === sessionId && autoAttaching) explicitlyDetached.add(sessionId);
    event("Target.detachedFromTarget", { sessionId, targetId });
  }

  function event(method: string, params: Record<string, unknown>): void {
    send({ method, params });
  }
}
