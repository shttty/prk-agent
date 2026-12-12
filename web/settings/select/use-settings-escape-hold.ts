import { useContext, useEffect, useRef } from "react";
import { SettingsEscapeHold } from "../dialog/settings-escape-context.ts";

/** Hold the outer settings modal's Escape handler while a nested dropdown or overlay is open. */
export function useSettingsEscapeHold(active: boolean) {
  const holdEscape = useContext(SettingsEscapeHold);
  const heldRef = useRef(false);

  useEffect(() => {
    if (active && !heldRef.current) {
      heldRef.current = true;
      holdEscape(true);
    } else if (!active && heldRef.current) {
      heldRef.current = false;
      holdEscape(false);
    }
  }, [active, holdEscape]);

  useEffect(() => () => {
    if (heldRef.current) {
      heldRef.current = false;
      holdEscape(false);
    }
  }, [holdEscape]);
}
