import type { TabNode } from "flexlayout-react";
import type { SavedPanel } from "../../../workspace/editor-layout/editor-layout-types.ts";

/** FlexLayout config holds the params already checked at the saved layout boundary or supplied by the engine. */
export function tabParams(node: TabNode): NonNullable<SavedPanel["params"]> {
  return node.getConfig() ?? {};
}
