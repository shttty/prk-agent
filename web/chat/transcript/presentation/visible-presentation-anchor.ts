import type { PresentationAnchor } from "../../../workbench/session-storage/session-storage-types.ts";
export function visiblePresentationAnchor(viewport: HTMLElement): PresentationAnchor | null {
  const viewportTop = viewport.getBoundingClientRect().top;
  const viewportBottom = viewportTop + viewport.clientHeight;
  for (const node of viewport.querySelectorAll(".pi-message")) {
    const rect = node.getBoundingClientRect();
    if (rect.bottom > viewportTop + 2 && rect.top < viewportBottom) {
      return { key: node.getAttribute("data-message-id") || "", offset: rect.top - viewportTop };
    }
  }
  return null;
}
