import { Component, type ContextType } from "react";
import { PresentationContext } from "./presentation-context.ts";
import { findPresentationAnchor } from "./presentation/find-presentation-anchor.ts";
import type { ViewportRef } from "./scroll-types.ts";

type Props = { viewportRef: ViewportRef; following: boolean; tailId?: string; tail: number; running: boolean; measureMounted: () => void };

// The live answer can be re-keyed twice: first as a snapshot row, then with its entry ID.
// Each first measurement compensates for the entire estimate, including text below the reader.
export class AnswerAnchor extends Component<Props, unknown, number | null> {
  static contextType = PresentationContext;
  declare context: ContextType<typeof PresentationContext>;

  getSnapshotBeforeUpdate(previous: Props): number | null {
    const { following, tail, tailId, running, viewportRef } = this.props;
    if (following || previous.tail !== tail || running || (!previous.running && previous.tailId === tailId)) return null;
    const viewport = viewportRef.current;
    if (!viewport) return null;
    const body = answerBody(viewport, previous.tailId);
    if (!body || body.hasAttribute("data-quote-entry")) return null;
    const rect = body.getBoundingClientRect();
    const bounds = viewport.getBoundingClientRect();
    return rect.top < bounds.bottom && rect.bottom > bounds.top ? rect.top - bounds.top : null;
  }

  componentDidUpdate(_previous: Props, _state: unknown, offset: number | null) {
    const viewport = this.props.viewportRef.current;
    if (offset === null || !viewport) return;
    const body = answerBody(viewport, this.props.tailId);
    if (!body) return;
    // The preceding process can fold in this same commit. Measure its final height,
    // including rows re-keyed above the answer while the virtualizer skips scrolling rows.
    const row = body.closest(".pi-message");
    row?.setAttribute("data-anchoring-answer", "");
    this.props.measureMounted();
    row?.removeAttribute("data-anchoring-answer");
    this.context?.preserveDisclosure(body, viewport.getBoundingClientRect().top + offset);
  }

  render() { return null; }
}

function answerBody(viewport: Element, key?: string) {
  const row = findPresentationAnchor(viewport, { key });
  const parts = row?.querySelectorAll('.pi-markdown[data-quote-role="assistant"]');
  return parts?.[parts.length - 1];
}
