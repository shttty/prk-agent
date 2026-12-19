import { useCallback, useLayoutEffect, useRef } from "react";
import { overlayHistory } from "./overlay-history.ts";

export function useBackToClose(open: boolean, close: () => void, phoneOnly = false) {
  const closeRef = useRef(close);
  closeRef.current = close;
  useLayoutEffect(() => {
    if (!open) return;
    const register = () => overlayHistory.open(() => closeRef.current());
    if (!phoneOnly) return register();
    const phone = matchMedia("(width < 48em)");
    let unregister: (() => void) | undefined;
    const update = () => {
      unregister?.();
      unregister = phone.matches ? register() : undefined;
    };
    update();
    phone.addEventListener("change", update);
    return () => { phone.removeEventListener("change", update); unregister?.(); };
  }, [open, phoneOnly]);
  return useCallback((next: () => void) => {
    if (open) overlayHistory.navigate(next);
    else next();
  }, [open]);
}
