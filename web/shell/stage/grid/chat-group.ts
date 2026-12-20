import { TabSetNode, type Model } from "flexlayout-react";
import { CHAT_ID } from "./stage-constants.ts";

export function chatGroup(model: Model) {
  const group = model.getNodeById(CHAT_ID)?.getParent();
  if (!(group instanceof TabSetNode)) throw new Error("Missing stage chat group");
  return group;
}
