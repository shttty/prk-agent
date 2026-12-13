import { memo } from "react";
import { useWorkbench } from "../../workbench/subscription/use-workbench.ts";
import type { ChatActions } from "../thread/chat-actions-types.ts";
import { nativeWidget } from "./widgets/native-widget.ts";
import { ExtensionNode } from "./ExtensionNode.tsx";
/** Header/footer, or the widgets of one placement: each in its own tray card, unless plugin-renderers.js draws it natively. */
export const ExtensionRegion = memo(function ExtensionRegion({ actions, placement }: { actions: ChatActions; placement: string }) {
  const region = useWorkbench((state) => {
    const render = state.session.extensionUiRender ?? state.session.cachedDisplay?.extensionUiRender;
    return placement === "header" || placement === "footer" ? render?.[placement] : render?.widgets;
  });
  const act = (args: { nodeId: string; componentOperation: string; value?: unknown }) => { void actions.extensionUiAction("component", args); };
  if (!region) return null;
  if (!Array.isArray(region)) return <ExtensionNode node={region} onAction={act} className={`extension-ui-${placement}`} />;
  return region.filter((widget) => widget.placement === placement).map((widget) => {
    const native = nativeWidget(widget.key, widget.node);
    if (native) return <native.Component key={widget.key} data={native.data} />;
    return <div key={widget.key} className="extension-ui-widget" data-placement={placement} data-widget-key={widget.key}><ExtensionNode node={widget.node} onAction={act} /></div>;
  });
});
