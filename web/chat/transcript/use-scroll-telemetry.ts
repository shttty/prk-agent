import { useWorkbenchStore } from "../../workbench/subscription/use-workbench-store.ts";
import { useCallback, useEffect, useLayoutEffect } from "react";
import { elementScroll, type VirtualizerOptions } from "@tanstack/react-virtual";
import type { UiTelemetryEvent } from "../../../src/gateway/wire/web-types.ts";
import { useWorkbench } from "../../workbench/subscription/use-workbench.ts";
import { visiblePresentationAnchor } from "./presentation/visible-presentation-anchor.ts";
import type { ViewportRef } from "./scroll-types.ts";

export function useScrollTelemetry(viewportRef: ViewportRef, following: boolean, running: boolean) {
  const telemetry = useWorkbench(state => state.telemetry);
  const store = useWorkbenchStore();

  const command = useCallback((source: UiTelemetryEvent["source"], run: () => void) => {
    const active = store.getSnapshot().telemetry;
    if (active) active.command(source, run);
    else run();
  }, [store]);
  useLayoutEffect(() => { telemetry?.status(following, running); }, [telemetry, following, running]);
  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport || !telemetry || telemetry.signal.aborted) return;
    const { record, nextId } = telemetry;
    let previous: { key: string; y: number; top: number; anchor: number } | undefined;
    let touchY: number | undefined;
    let frame = 0;
    const sample = () => {
      frame = 0;
      const visible = visiblePresentationAnchor(viewport);
      if (!visible) { previous = undefined; return; }
      const { key, offset: y } = visible;
      const { scrollTop: top, clientHeight: view, scrollHeight: height } = viewport;
      const same = previous?.key === key ? previous : undefined;
      const anchor = same?.anchor ?? nextId();
      // Residual motion after accounting for native scrolling is a layout displacement.
      const delta = same ? y - same.y + top - same.top : 0;
      const jump = Math.abs(delta) > 48 || (previous && Math.abs(top - previous.top) > Math.max(120, view / 3));
      record({ kind: "anchor", anchor, y, top, view, height, delta }, jump ? "jump" : undefined);
      previous = { key, y, top, anchor };
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(sample); };
    const controller = new AbortController();
    const options = { signal: controller.signal, passive: true };
    viewport.addEventListener("scroll", () => {
      record({ kind: "scroll", top: viewport.scrollTop });
      schedule();
    }, options);
    viewport.addEventListener("wheel", e => record({ kind: "intent", source: "wheel", delta: e.deltaY }), options);
    viewport.addEventListener("pointerdown", () => record({ kind: "intent", source: "pointer" }), options);
    viewport.addEventListener("touchstart", e => {
      touchY = e.touches[0]?.clientY;
      record({ kind: "intent", source: "touch" });
    }, options);
    viewport.addEventListener("touchmove", e => {
      const y = e.touches[0]?.clientY;
      if (y !== undefined && touchY !== undefined) record({ kind: "intent", source: "touch", delta: touchY - y });
      touchY = y;
    }, options);
    document.addEventListener("keydown", e => {
      if (e.target !== document.body && !(e.target instanceof Node && viewport.contains(e.target))) return;
      if (["PageUp", "PageDown", "ArrowUp", "ArrowDown", "Home", "End", " "].includes(e.key)) record({ kind: "intent", source: "key" });
    }, options);
    const resize = new ResizeObserver(schedule);
    resize.observe(viewport);
    const list = viewport.querySelector(".pi-transcript-list");
    if (list) resize.observe(list);
    const stop = () => {
      controller.abort();
      resize.disconnect();
      cancelAnimationFrame(frame);
      telemetry.signal.removeEventListener("abort", stop);
    };
    telemetry.signal.addEventListener("abort", stop);
    return stop;
  }, [telemetry, viewportRef]);
  const scrollToFn: VirtualizerOptions<HTMLDivElement, Element>["scrollToFn"] = telemetry ? (offset, options, instance) => {
    elementScroll(offset, options, instance);
    telemetry.write(offset, options.adjustments);
  } : elementScroll;
  return { scrollToFn, command };
}
