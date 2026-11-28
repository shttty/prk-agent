import type { ReactNode } from "react";
import { createContext } from "react";
import { useContext } from "react";
import { lazy } from "react";
import { dockComponents } from "../../workspace/editor-dock/dock-components.tsx";
import { dockTabComponents } from "../../workspace/editor-dock/dock-tab-components.tsx";
import { FilePanel } from "../../workspace/file-editor/FilePanel.tsx";
import { FileTab } from "../../workspace/file-editor/FileTab.tsx";
import { DiffPanel } from "../../workspace/diff-view/DiffPanel.tsx";
import { DiffTab } from "../../workspace/diff-view/DiffTab.tsx";
import { TerminalTab } from "../../workspace/terminal/TerminalTab.tsx";
import { CHAT_COMPONENT } from "./grid/stage-constants.ts";

// xterm stays out of the stage chunk, which the chat waits for, and is fetched right after it so a workspace opened for
// the first time does not wait for the network before its shell shows.
const loadTerminal = () => import("../../workspace/terminal/TerminalDockPanel.tsx");
void loadTerminal();
const TerminalDockPanel = lazy(loadTerminal);

/** The chat column the page built for the stage's chat panel (dockview-react portals keep React context). */
export const StageChat = createContext<ReactNode>(null);

function ChatPart() { return useContext(StageChat); }

export const STAGE_COMPONENTS = { [CHAT_COMPONENT]: ChatPart, ...dockComponents({ FilePanel, DiffPanel, TerminalPanel: TerminalDockPanel }) };

export const STAGE_TABS = dockTabComponents({ FileTab, DiffTab, TerminalTab });
