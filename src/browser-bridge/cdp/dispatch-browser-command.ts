import type { BridgeBrowser } from "../bridge-types.ts";
import type { CdpParams } from "./cdp-types.ts";
import { CdpError } from "./cdp-types.ts";
import { describeBrowserVersion } from "./describe-browser-version.ts";
import type { assembleTargetSubscriptions } from "./targets/assemble-target-subscriptions.ts";
import { describeTarget } from "./targets/describe-target.ts";

export async function dispatchBrowserCommand(
  browser: BridgeBrowser, targets: ReturnType<typeof assembleTargetSubscriptions>, method: string, params: CdpParams = {},
): Promise<unknown> {
  switch (method) {
    case "Browser.getVersion": return describeBrowserVersion(browser);
    case "Browser.setDownloadBehavior": return {}; // Keep the desktop browser’s own download policy.
    case "Browser.getWindowForTarget":
    case "Browser.getWindowBounds":
    case "Browser.setWindowBounds":
      throw new CdpError(`${method} is not available for bridged desktop tabs.`, -32601);
    case "Target.getBrowserContexts": return { browserContextIds: [] };
    case "Target.getTargets": return { targetInfos: [...browser.tabs.values()].map(targets.describe) };
    case "Target.getTargetInfo": {
      const requested = stringParam(params, "targetId");
      const targetInfo = requested === undefined || requested === browser.id
        ? describeTarget({ targetId: browser.id, title: "", url: "" }, true, "browser")
        : targets.describe(requireTab(requested));
      return { targetInfo };
    }
    case "Target.setDiscoverTargets": targets.discover(enabled(params, "discover")); return {};
    case "Target.setAutoAttach":
      requireFlat(params);
      targets.autoAttach(enabled(params, "autoAttach"));
      return {};
    case "Target.attachToTarget":
      requireFlat(params);
      return targets.attach(requireTab(stringParam(params, "targetId")));
    case "Target.detachFromTarget":
      targets.detach(stringParam(params, "sessionId"), stringParam(params, "targetId"));
      return {};
    case "Target.createTarget": {
      const context = stringParam(params, "browserContextId");
      if (context !== undefined && context !== "default") throw new CdpError("Unknown browser context.", -32000);
      const url = stringParam(params, "url") || undefined;
      const result = await browser.request({ type: "createTab", url });
      if (!result || typeof result !== "object" || !("targetId" in result) || typeof result.targetId !== "string" || !result.targetId) {
        throw new CdpError("Browser did not return the created target ID.", -32000);
      }
      return { targetId: result.targetId };
    }
    case "Target.closeTarget": {
      const tab = requireTab(stringParam(params, "targetId"));
      await browser.request({ type: "closeTab", targetId: tab.targetId });
      // The extension normally detaches first; a successful response also retires this exact session.
      browser.detachTarget(tab.targetId, tab.sessionId);
      return { success: true };
    }
    case "Target.activateTarget": {
      const tab = requireTab(stringParam(params, "targetId"));
      await browser.request({ type: "activateTab", targetId: tab.targetId });
      return {};
    }
    case "Target.disposeBrowserContext":
      throw new CdpError("The desktop browser's default context cannot be disposed.", -32000);
    default: throw new CdpError(`Unsupported browser CDP method: ${method}`, -32601);
  }

  function requireTab(targetId: string | undefined) {
    if (!targetId) throw new CdpError("Expected targetId.");
    const tab = browser.tabs.get(targetId);
    if (!tab) throw new CdpError("No target with the requested ID.", -32000);
    return tab;
  }
}

function stringParam(params: CdpParams, name: string): string | undefined {
  const value = params[name];
  if (value === undefined || typeof value === "string") return value;
  throw new CdpError(`Expected ${name} to be a string.`);
}

function enabled(params: CdpParams, name: string): boolean {
  const value = params[name];
  if (typeof value === "boolean") return value;
  throw new CdpError(`Expected ${name} to be a boolean.`);
}

function requireFlat(params: CdpParams): void {
  if (params.flatten !== undefined && params.flatten !== true) throw new CdpError("Only flat CDP sessions are supported.");
}
