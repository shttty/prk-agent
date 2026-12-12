import type { LayoutState } from "../../layout/layout-types.ts";
import { fitWidths } from "../../layout/fit-widths.ts";
import { layout } from "../../layout/layout-store.ts";
import { useSplitter } from "../../layout/use-splitter.ts";
import { RAIL_WIDTH } from "../../../sessions/sidebar/sidebar-constants.ts";
import { CARD_GAP, CHAT_MIN, SESSION_RAIL_MAX, TREE_MIN } from "../../layout/layout-table.ts";
import { GROUP_LIMITS } from "../../stage/grid/stage-constants.ts";

type ChromeWidthsOptions = { mobile: boolean; shellWidth: number; chrome: LayoutState };

export function useChromeWidths({ mobile, shellWidth, chrome }: ChromeWidthsOptions) {
  const full = shellWidth || window.innerWidth;
  const compact = !mobile && full <= SESSION_RAIL_MAX;
  const docked = !compact && chrome.sessionOpen;
  // A pinned directory must leave the chat and one workspace group usable side by side.
  const pinned = chrome.workspaceOpen && chrome.treePinned && chrome.treeOpen;
  const reserve = pinned && !compact ? TREE_MIN + CARD_GAP + GROUP_LIMITS.minimumWidth : 0;
  const expanded = fitWidths({ total: full, session: { open: true, width: chrome.sessionWidth }, reserve });
  const fit = mobile ? null : docked ? expanded : fitWidths({ total: full - RAIL_WIDTH, session: { open: false, width: chrome.sessionWidth } });
  const sidebarWidth = expanded.session;
  const treeMax = fit ? fit.chat - CHAT_MIN - CARD_GAP - GROUP_LIMITS.minimumWidth : undefined;
  const range = expanded.sessionRange;
  const clampSession = (value: number) => Math.round(Math.max(range[0], Math.min(range[1], value)));
  const sessionSplitter = useSplitter("x", sidebarWidth, (sessionWidth) => layout.set({ sessionWidth }), clampSession, { invert: true });
  return { fit, compact, sidebarWidth, treeMax, sessionSplitter };
}
