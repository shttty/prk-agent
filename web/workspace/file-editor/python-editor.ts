import { RangeSetBuilder, type Extension } from "@codemirror/state";
import { Decoration, EditorView, ViewPlugin, type ViewUpdate } from "@codemirror/view";
import { openShiki } from "../../chat/code/shiki/open-shiki.ts";
import type { ShikiSnapshot } from "../../chat/code/shiki/shiki-types.ts";

export function pythonEditor(scheme: "light" | "dark"): Extension {
  return ViewPlugin.fromClass(class {
    readonly source: ReturnType<typeof openShiki>;
    revision: number | null;
    snapshot?: ShikiSnapshot;
    decorations = Decoration.none;

    constructor(view: EditorView) {
      this.source = openShiki("python", scheme, snapshot => {
        if (snapshot.revision !== this.revision) return;
        this.snapshot = snapshot;
        this.decorations = visibleColors(view, snapshot);
        view.dispatch({});
      });
      this.revision = this.source.replace(0, 0, view.state.doc.toString());
    }

    update(update: ViewUpdate) {
      if (update.docChanged) {
        // Send one replacement per batch, even for a block indent or multiple selections.
        let from = update.startState.doc.length, to = 0, end = 0;
        update.changes.iterChangedRanges((fromA, toA, _fromB, toB) => {
          from = Math.min(from, fromA);
          to = toA;
          end = toB;
        });
        this.revision = this.source.replace(from, to, update.state.doc.sliceString(from, end));
        this.decorations = this.decorations.map(update.changes);
      } else if (update.viewportChanged && this.snapshot && this.snapshot.revision === this.revision) {
        this.decorations = visibleColors(update.view, this.snapshot);
      }
    }

    destroy() {
      this.revision = null;
      this.source.close();
    }
  }, {
    decorations: plugin => plugin.decorations,
    provide: plugin => EditorView.editorAttributes.of(view => {
      const colors = view.plugin(plugin)?.snapshot;
      return colors ? { style: `color:${colors.foreground};background-color:${colors.background}` } : null;
    }),
  });
}

const marks = new Map<string, Decoration>();

function visibleColors(view: EditorView, { lines }: ShikiSnapshot) {
  const result = new RangeSetBuilder<Decoration>();
  const text = view.state.doc;
  for (const { from, to } of view.visibleRanges) {
    const last = text.lineAt(to).number;
    for (let n = text.lineAt(from).number; n <= last; n++) {
      const offset = text.line(n).from;
      for (const token of lines[n - 1] ?? []) {
        const start = Math.max(from, offset + token.from);
        const end = Math.min(to, offset + token.to);
        if (start >= end) continue;
        let mark = marks.get(token.color);
        if (!mark) {
          mark = Decoration.mark({ attributes: { style: `color:${token.color}` } });
          marks.set(token.color, mark);
        }
        result.add(start, end, mark);
      }
    }
  }
  return result.finish();
}
