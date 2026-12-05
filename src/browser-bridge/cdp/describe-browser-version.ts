import type { BridgeBrowser } from "../bridge-types.ts";

export function describeBrowserVersion(browser: BridgeBrowser) {
  const userAgent = browser.userAgent ?? "";
  const product = userAgent.match(/(?:HeadlessChrome|Chrome|Chromium)\/[\d.]+/)?.[0] ?? "PRK/0";
  return { protocolVersion: "1.3", product, userAgent, revision: "", jsVersion: "" };
}
