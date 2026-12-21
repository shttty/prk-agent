import { Replayer } from "@rrweb/replay";
import css from "@rrweb/replay/dist/style.css?inline";
import { ReplayerEvents, type eventWithTime } from "@rrweb/types";

export function mountReplay(frame: HTMLIFrameElement, events: eventWithTime[]) {
  const doc = frame.contentDocument;
  if (!doc) throw new Error("Replay frame unavailable");
  // rrweb creates its sandbox under root. Install the inherited policy before it creates that frame.
  const policy = doc.createElement("meta");
  policy.httpEquiv = "Content-Security-Policy";
  policy.content = "default-src 'none'; script-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:; frame-src about:; base-uri 'none'";
  const style = doc.createElement("style");
  style.textContent = `${css}
body { margin: 0; overflow: hidden } .replayer-wrapper { transform-origin: top left }`;
  doc.head.append(policy, style);
  const player = new Replayer(events, {
    root: doc.body, triggerFocus: false, mouseTail: false, UNSAFE_replayCanvas: false, useVirtualDom: false, loadTimeout: 0,
  });
  player.iframe.style.border = "0";
  player.iframe.inert = true;
  // Scale the entire replay, including the pointer, without changing its recorded viewport or breakpoints.
  const fit = () => {
    const width = Number(player.iframe.width);
    const height = Number(player.iframe.height);
    if (!width || !height) return;
    const scale = Math.min(frame.clientWidth / width, frame.clientHeight / height, 1);
    player.wrapper.style.transform = `translateX(${(frame.clientWidth - width * scale) / 2}px) scale(${scale})`;
  };
  const observer = new ResizeObserver(fit);
  observer.observe(frame);
  player.on(ReplayerEvents.Resize, fit);
  player.on(ReplayerEvents.Destroy, () => observer.disconnect());
  return player;
}
