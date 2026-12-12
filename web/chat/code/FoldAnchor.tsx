import { Component, type ContextType, type RefObject } from "react";
import { PresentationContext } from "../transcript/presentation-context.ts";

type AnchorProps = {
  block: RefObject<HTMLElement | null>; rows: string[]; origin: number; expanded: boolean; full?: boolean;
};
type Reading = { row: number; top: number };

// A cache fill can commit before the loader resumes. Sample the visible row just before
// React prepends the hidden lines, and resolve it again if structured results replaced the DOM.
export class FoldAnchor extends Component<AnchorProps, unknown, Reading | null> {
  static contextType = PresentationContext;
  declare context: ContextType<typeof PresentationContext>;

  getSnapshotBeforeUpdate(previous: AnchorProps): Reading | null {
    if (!(this.props.expanded && !previous.expanded || this.props.full && !previous.full)) return null;
    const block = previous.block.current;
    const viewport = block?.closest<HTMLElement>("#transcript");
    if (!block || !viewport) return null;
    const { top, bottom } = viewport.getBoundingClientRect();
    for (const node of block.querySelectorAll<HTMLElement>("[data-fold-row]")) {
      const box = node.getBoundingClientRect();
      if (box.bottom <= top || box.top >= bottom) continue;
      const row = Number(node.dataset.foldRow);
      // Validate only this coordinate, never search by text: the first row may be byte-clipped.
      if (previous.rows[row - previous.origin]?.trimEnd() === this.props.rows[row - this.props.origin]?.trimEnd()) {
        return { row, top: box.top };
      }
    }
    return null;
  }

  componentDidUpdate(_previous: AnchorProps, _state: unknown, reading: Reading | null) {
    if (!reading) return;
    const node = this.props.block.current?.querySelector(`[data-fold-row="${reading.row}"]`);
    if (node) this.context?.preserveDisclosure(node, reading.top);
  }

  render() { return null; }
}
