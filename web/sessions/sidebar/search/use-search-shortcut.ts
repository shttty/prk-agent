import { useEffect, type RefObject } from "react";

// Fields that take typed text; a focused radio or button (the view tabs, say) does not.
const EDITABLE = "textarea, select, [contenteditable]:not([contenteditable=\"false\"]), input:not([type=radio], [type=checkbox], [type=button], [type=submit], [type=reset], [type=range], [type=color], [type=file])";

/** "/" focuses the session search while focus is not in something that takes text (the composer, an editor, a terminal), so it never takes a keystroke meant for typing. */
export function useSearchShortcut(input: RefObject<HTMLInputElement | null>, enabled: boolean) {
  useEffect(() => {
    if (!enabled) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "/" || event.defaultPrevented || event.isComposing || event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.target instanceof Element && event.target.closest(EDITABLE)) return;
      if (!input.current) return;
      event.preventDefault();
      input.current.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [input, enabled]);
}
