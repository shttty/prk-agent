import { useContext, useLayoutEffect, useRef, useState, type MouseEvent, type SyntheticEvent } from "react";
import { flushSync } from "react-dom";
import { PresentationContext } from "../presentation-context.ts";
import { saveDisclosure } from "./save-disclosure.ts";

/** Native find reveals closed details from the inside out. Leave the matched text nodes
 * intact: replacing them with highlighted spans or a Markdown tree loses the browser's range. */
export function useProcessDisclosure(key: string, requested: boolean, protectReading = false) {
  const context = useContext(PresentationContext);
  const [revealed, setRevealed] = useState(false);
  const ref = useRef<HTMLDetailsElement>(null);
  const [reading, setReading] = useState(false);
  const open = requested || reading;
  useLayoutEffect(() => {
    const body = ref.current?.lastElementChild;
    if (!open || !(protectReading || reading) || !body) return;
    const doc = body.ownerDocument;
    const check = () => {
      const selection = doc.getSelection();
      setReading(body.contains(doc.activeElement) || Boolean(selection && !selection.isCollapsed && selection.containsNode(body, true)));
    };
    check();
    doc.addEventListener("selectionchange", check);
    body.addEventListener("focusin", check);
    body.addEventListener("focusout", check);
    return () => {
      doc.removeEventListener("selectionchange", check);
      body.removeEventListener("focusin", check);
      body.removeEventListener("focusout", check);
    };
  }, [open, protectReading, reading]);
  const onToggle = (event: SyntheticEvent<HTMLDetailsElement>) => {
    const node = event.currentTarget;
    if (node !== event.target || node.open === open) return;
    // The presentation store notifies synchronously. Commit both flags before formatting can replace the match.
    flushSync(() => {
      setRevealed(node.open);
      saveDisclosure(context?.actions, key, node.open);
    });
  };
  const toggle = (event: MouseEvent<HTMLElement>) => {
    event.preventDefault();
    context?.preserveDisclosure(event.currentTarget);
    event.currentTarget.closest("[data-process-scroll]")?.setAttribute("data-process-reading", "");
    setReading(false);
    setRevealed(false);
    saveDisclosure(context?.actions, key, !open);
  };
  return { details: { ref, open, onToggle, "data-process-open": open }, toggle, active: open && !revealed };
}
