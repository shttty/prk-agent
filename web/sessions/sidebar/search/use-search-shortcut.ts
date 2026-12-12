import { useEffect, useLayoutEffect, useRef } from "react";

// Fields that take typed text; a focused radio or button (the view tabs, say) does not.
const EDITABLE = "textarea, select, [contenteditable]:not([contenteditable=\"false\"]), input:not([type=radio], [type=checkbox], [type=button], [type=submit], [type=reset], [type=range], [type=color], [type=file])";
const focusSearch = () => document.getElementById("session-search")?.focus({ preventScroll: true });

/** "/" focuses the session search while focus is not in something that takes text (the composer, an editor, a terminal), so it never takes a keystroke meant for typing. */
export function useSearchShortcut(enabled: boolean, reveal?: () => void) {
  // In rail mode the search field mounts only after the keyboard request opens the list.
  const pending = useRef(false);
  useLayoutEffect(() => {
    if (!pending.current || reveal) return;
    pending.current = false;
    if (enabled) focusSearch();
  }, [enabled, reveal]);
  useEffect(() => {
    if (!enabled) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "/" || event.defaultPrevented || event.isComposing || event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.target instanceof Element && event.target.closest(EDITABLE)) return;
      if (event.target instanceof Element && event.target.closest('[role="dialog"], [role="menu"]')) return;
      event.preventDefault();
      if (reveal) {
        pending.current = true;
        reveal();
      } else focusSearch();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [enabled, reveal]);
}
