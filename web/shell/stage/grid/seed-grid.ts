import type { Extent, Extents } from "./grid-types.ts";
import { parseSavedLayout } from "../../../workspace/editor-layout/parse-saved-layout.ts";
import { isRecord } from "../../../workspace/editor-layout/is-record.ts";
import { CHAT_ID } from "./stage-constants.ts";
import { CHAT_COMPONENT } from "./stage-constants.ts";
import { holdsChat } from "./stage-constants.ts";
import { leaves } from "../../../workspace/editor-layout/leaves.ts";
import { fitPreferred } from "./fit-preferred.ts";
import { leafExtents } from "./leaf-extents.ts";
import { Orientation, type SerializedDockview } from "dockview-react";
import { stageGrid } from "./grid-of.ts";

const isSize = (size: unknown): size is Extent => isRecord(size) && typeof size.width === "number" && Number.isFinite(size.width) && typeof size.height === "number" && Number.isFinite(size.height);

/** Read a desktop grid, never the phone's independent editor document. */
export function seedGrid(saved: unknown, size: Extent): { saved: SerializedDockview; main: string | null; preferred: Extents } {
  const { width, height } = size;
  const layout = isRecord(saved) ? parseSavedLayout(JSON.stringify(saved), { [CHAT_ID]: CHAT_COMPONENT }) : null;
  const savedRecord = isRecord(saved) ? saved : {};
  const grid = layout ? stageGrid(layout.grid) : null;
  const extents = grid ? leafExtents(grid) : {};
  const savedMain = savedRecord.main;
  const main = typeof savedMain === "string" && Object.hasOwn(extents, savedMain) ? savedMain : null;
  const anchor = main ?? (layout ? leaves(layout.grid.root)?.find(holdsChat)?.id : null);
  const savedPreferred = isRecord(savedRecord.preferred) ? savedRecord.preferred : {};
  const preferred: Extents = Object.fromEntries(Object.entries(extents).filter(([id]) => id !== anchor).map(([id, size]) => { const wanted = savedPreferred[id]; return [id, isSize(wanted) ? wanted : size]; }));
  if (layout && grid && anchor && leaves(grid.root)?.some((group) => holdsChat(group) && group.views.length === 1)) {
    return { saved: { ...layout, grid: fitPreferred(grid, preferred, width, height, main) }, main, preferred };
  }
  const blank: SerializedDockview = {
    grid: { ...size, orientation: Orientation.HORIZONTAL, root: { type: "branch", size: height, data: [
      { type: "leaf", size: width, data: { id: "chat-group", views: [CHAT_ID], activeView: CHAT_ID } },
    ] } },
    panels: { [CHAT_ID]: { id: CHAT_ID, contentComponent: CHAT_COMPONENT, title: CHAT_COMPONENT } },
  };
  return { saved: blank, main: null, preferred: {} };
}
