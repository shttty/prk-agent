import { flushSync } from "react-dom";

// One transient history entry for the entire stack. The visible layer owns its
// lifetime: if it declines dismissal (busy), it remains on top for the next Back.
const layers = new Set<() => void>();
let returning = false;
let selectedUrl: string | undefined;
let afterBack: (() => void) | undefined;

function reconcile() {
  if (returning) return;
  if (layers.size) {
    if (!history.state?.piOverlay) history.pushState({ ...history.state, piOverlay: true }, "");
  } else if (history.state?.piOverlay) {
    returning = true;
    history.back();
  }
}

export const overlayHistory = {
  open(close: () => void) {
    layers.add(close);
    reconcile();
    return () => {
      layers.delete(close);
      // A sibling can replace this layer in the same React commit.
      queueMicrotask(reconcile);
    };
  },
  navigate(next: () => void) {
    if (afterBack || returning) return;
    afterBack = next;
    history.back();
  },
  selected(url: URL) {
    // Session selection may replace the transient entry before manual dismissal.
    if (history.state?.piOverlay) selectedUrl = url.href;
  },
  consumeBack() {
    if (!returning && !layers.size) return false;
    const close = returning ? undefined : [...layers].at(-1);
    returning = false;
    if (selectedUrl) history.replaceState(history.state, "", selectedUrl);
    selectedUrl = undefined;
    const next = afterBack;
    afterBack = undefined;
    if (close) flushSync(close);
    next?.();
    reconcile();
    return true;
  },
};
