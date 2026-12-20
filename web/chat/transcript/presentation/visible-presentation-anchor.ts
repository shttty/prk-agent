import type { PresentationAnchor } from "../../../workbench/session-storage/session-storage-types.ts";
export function visiblePresentationAnchor(viewport: HTMLElement): PresentationAnchor | null {
  const viewportTop = viewport.getBoundingClientRect().top;
  const viewportBottom = viewportTop + viewport.clientHeight;
  let batch: PresentationAnchor | null = null;
  for (const node of viewport.querySelectorAll(".pi-message")) {
    if (node.matches(".pi-message-peer") && node.closest("details[data-arrival]:not([open])")) continue;
    const rect = node.getBoundingClientRect();
    if (rect.height === 0) continue;
    if (rect.bottom > viewportTop + 2 && rect.top < viewportBottom) {
      const anchor = { key: node.getAttribute("data-message-id") || "", offset: rect.top - viewportTop };
      // An earlier page can insert letters between this summary and the text being read.
      if (node.matches("details[data-arrival=batch][open] > summary")) { batch = anchor; continue; }
      return node.matches(".pi-message-peer") ? anchor : batch ?? anchor;
    }
  }
  return batch;
}
