import type { TabNode } from "flexlayout-react";

/** FlexLayout config holds the params already checked at the saved layout boundary or supplied by the engine. */
export function tabParams(node: TabNode): { path?: string; name?: string } {
  return node.getConfig() ?? {};
}
