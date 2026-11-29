import { useCallback, useEffect, useRef } from "react";
export function useBackToClose(open: boolean, close: () => void) {
  const closeRef = useRef(close);
  closeRef.current = close;
  const afterBack = useRef<(() => void) | null>(null);
  useEffect(() => {
    if (!open) return undefined;
    globalThis.history.pushState({ ...(globalThis.history.state || {}), piOverlay: true }, "");
    let popped = false;
    const onPop = () => {
      popped = true;
      const next = afterBack.current;
      afterBack.current = null;
      closeRef.current();
      next?.();
    };
    globalThis.addEventListener("popstate", onPop);
    return () => {
      globalThis.removeEventListener("popstate", onPop);
      afterBack.current = null;
      if (!popped && globalThis.history.state?.piOverlay) globalThis.history.back();
    };
  }, [open]);
  // A navigation must replace the previous entry, not the scrim's transient entry.
  return useCallback((next: () => void) => {
    if (!open) { next(); return; }
    if (afterBack.current) return;
    afterBack.current = next;
    globalThis.history.back();
  }, [open]);
}
