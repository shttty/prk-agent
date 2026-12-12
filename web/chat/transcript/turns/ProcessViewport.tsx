import { useContext, useLayoutEffect, useRef, type ReactNode } from "react";
import { PresentationContext } from "../presentation-context.ts";
import { isAtTranscriptEnd } from "../is-at-transcript-end.ts";

type ProcessViewportProps = { live: boolean; open?: boolean; grouped?: boolean; children?: ReactNode };

export function ProcessViewport({ live, open = true, grouped = false, children }: ProcessViewportProps) {
  const viewport = useRef<HTMLDivElement>(null);
  const preserve = useContext(PresentationContext)?.preserveDisclosure;
  useLayoutEffect(() => {
    const node = viewport.current;
    const content = node?.firstElementChild;
    if (!node || !content) return;
    if (!live) {
      // Don't uncap a closing fold mid-animation. If left open, keep the visible text in place
      // as its inner scroll offset becomes part of the outer virtual row again.
      if (!node.hasAttribute("data-process-live")) return;
      if (!open) {
        node.setAttribute("data-process-live", "closing");
        return;
      }
      const transcript = node.closest<HTMLElement>("#transcript");
      const rect = node.getBoundingClientRect();
      const offset = node.scrollTop;
      const reading = transcript && node.dataset.processLive !== "closing" && rect.top < transcript.getBoundingClientRect().bottom
        && (!isAtTranscriptEnd(transcript) || node.hasAttribute("data-process-reading"));
      node.removeAttribute("data-process-live");
      node.removeAttribute("data-process-reading");
      if (reading) {
        const growth = node.getBoundingClientRect().height - rect.height;
        const delta = rect.bottom <= transcript.getBoundingClientRect().top ? growth : offset;
        if (growth > 0) preserve?.(node, rect.top - delta);
      }
      return;
    }
    node.setAttribute("data-process-live", "");
    if (!open) return;
    let top = node.scrollTop;
    const pause = () => node.setAttribute("data-process-reading", "");
    const scroll = () => {
      if (node.scrollTop < top && !isAtTranscriptEnd(node)) pause();
      else if (node.scrollTop > top && isAtTranscriptEnd(node)) node.removeAttribute("data-process-reading");
      top = node.scrollTop;
    };
    const sync = () => {
      if (!node.clientHeight) return;
      const overflow = node.scrollHeight > node.clientHeight + 1;
      node.toggleAttribute("data-process-scroll", overflow);
      if (overflow && node.tabIndex !== 0) node.tabIndex = 0;
      if (!overflow) node.removeAttribute("tabindex");
      // A drag can move the viewport before the next scroll event. A size clamp is still at the end.
      if (node.scrollTop < top && !isAtTranscriptEnd(node)) pause();
      if (!overflow) node.removeAttribute("data-process-reading");
      const selection = node.ownerDocument.getSelection();
      if (overflow && !node.hasAttribute("data-process-reading") && !(selection && !selection.isCollapsed && selection.containsNode(node, true))) {
        node.scrollTop = node.scrollHeight;
      }
      top = node.scrollTop;
    };
    const observer = new ResizeObserver(sync);
    observer.observe(content);
    observer.observe(node);
    node.addEventListener("scroll", scroll);
    return () => {
      observer.disconnect();
      node.removeEventListener("scroll", scroll);
      node.removeAttribute("data-process-scroll");
      node.removeAttribute("tabindex");
    };
  }, [live, open, preserve]);
  return <div ref={viewport} className="pi-process-viewport" role={live ? "region" : undefined} aria-label={live ? "执行过程" : undefined}>
    <div className={grouped ? "pi-turn-steps" : undefined}>{children}</div>
  </div>;
}
