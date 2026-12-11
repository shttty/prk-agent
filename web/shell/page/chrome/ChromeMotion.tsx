import PanelMotion from "../../../design-system/motion/PanelMotion.tsx";

const findElement = (selector: string) => () => {
  const node = document.querySelector(selector);
  return node instanceof HTMLElement ? node : null;
};

// Desktop: the popover holding the panel (it is the box placed under the pill); phone: the sheet.
const findMonitor = findElement(".pi-monitor-dropdown:not(.pi-ghost), .pi-monitor-panel[data-mobile]:not(.pi-ghost)");
const findPane = findElement("#workspace-pane");

type ChromeMotionProps = { mobile: boolean; monitor: boolean; pane: boolean; workspace: boolean };

/** Open/close motion of floating chrome overlays: the phone workspace overlay slides from the right; the monitor panel
 * settles down from its pill and fades on desktop (skipping the leaving ghost only on the auto-fold beat when opening
 * the desktop workspace), and on the phone comes down opaque from under the top bar. */
export function ChromeMotion({ mobile, monitor, pane, workspace }: ChromeMotionProps) {
  return <>
    <PanelMotion shown={monitor} find={findMonitor} edge="up" distance="rise" fade={!mobile} muteLeave={!mobile && workspace} drop={["pi-monitor-dropdown", "pi-monitor-panel"]} />
    <PanelMotion shown={pane} find={findPane} edge="right" drop={["pi-workspace-pane"]} />
  </>;
}
