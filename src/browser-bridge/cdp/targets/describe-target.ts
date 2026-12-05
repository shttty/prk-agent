import type { BridgeTabInfo } from "../../bridge-types.ts";

export function describeTarget(target: Pick<BridgeTabInfo, "targetId" | "title" | "url">, attached: boolean, type = "page") {
  return { targetId: target.targetId, type, title: target.title, url: target.url, attached, canAccessOpener: false, browserContextId: "default" };
}
