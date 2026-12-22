import { useContext, useMemo, type ReactNode } from "react";
import { Actions, Layout, TabNode, TabSetNode, type Model } from "flexlayout-react";
import { TERMINAL_COMPONENT } from "../../workspace/editor-layout/editor-layout-constants.ts";
import { CHAT_ID } from "./grid/stage-constants.ts";
import { returnWeight } from "./grid/return-weight.ts";
import { tabParams } from "./grid/tab-params.ts";
import { StageChat, StageContent, StageModel, type StageTerminal } from "./StageContent.tsx";
import { StageTab } from "./StageTab.tsx";
import { layoutLabel } from "./layout-label.ts";

function Chat() { return useContext(StageChat); }

/** A moving selected terminal never went inactive, so its normal visibility effect won't refocus it. */
function focusMoved(model: Model, id: string) {
  const moved = model.getNodeById(id);
  const tab = moved instanceof TabSetNode ? moved.getSelectedNode() : moved;
  if (!(tab instanceof TabNode) || tab.getComponent() !== TERMINAL_COMPONENT) return;
  const shell = tabParams(tab).name;
  const root = tab.getLayoutRef();
  requestAnimationFrame(() => {
    if (!root?.isConnected || !shell || !tab.isVisible()) return;
    root.querySelector<HTMLElement>(`.pi-term[data-shell="${CSS.escape(shell)}"] .xterm-helper-textarea`)?.focus({ preventScroll: true });
  });
}

type StageLayoutProps = { model: Model; corner?: string; controls?: ReactNode; TerminalPanel: StageTerminal };

export function StageLayout({ model, corner, controls, TerminalPanel }: StageLayoutProps) {
  const phone = corner === undefined;
  const factory = (node: TabNode) => node.getId() === CHAT_ID ? <Chat /> : <StageContent id={node.getId()} TerminalPanel={TerminalPanel} />;
  const move = useMemo(() => returnWeight(model), [model]);
  return <StageModel.Provider value={model}>
    <Layout model={model} factory={factory} realtimeResize supportsPopout={false} i18nTranslator={layoutLabel}
      invalidateTabContentOnParentRender={false}
      onContextMenu={phone ? (_node, event) => event.preventDefault() : undefined}
      onAction={(action) => {
        if (phone) return action.type === Actions.SELECT_TAB || action.type === Actions.SET_ACTIVE_TABSET ? action : undefined;
        if (action.type === Actions.DELETE_TAB || action.type === Actions.DELETE_TABSET) return undefined;
        if (action.type === Actions.MOVE_NODE) focusMoved(model, action.data.fromNode);
        return move(action);
      }}
      onRenderTab={(node, values) => {
        // Stamps and overflow items reuse content in a separate React root, without workspace providers.
        // Only the tab strip renders buttons; stamps use the model's accessible name.
        values.content = null;
        values.buttons.push(<StageTab key={node.getId()} node={node} />);
      }}
      onRenderTabSet={(node, values) => {
        if (node.getId() === corner && controls) values.buttons.push(<div key="controls" className="pi-stage-actions">{controls}</div>);
      }} />
  </StageModel.Provider>;
}
