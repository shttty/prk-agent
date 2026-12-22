/** KaTeX renders a visual tree and a MathML tree. Copy each formula exactly once. */
export function selectedText(selection: Selection) {
  const range = selection.getRangeAt(0).cloneRange();
  const formula = (node: Node) => (node instanceof Element ? node : node.parentElement)?.closest("[data-tex-source]");
  const start = formula(range.startContainer);
  const end = formula(range.endContainer);
  if (start) range.setStartBefore(start);
  if (end) range.setEndAfter(end);
  const fragment = range.cloneContents();
  const formulas = fragment.querySelectorAll<HTMLElement>("[data-tex-source]");
  if (!formulas.length) return selection.toString();
  for (const node of formulas) node.replaceWith(node.dataset.texSource ?? "");
  for (const node of fragment.querySelectorAll("br,p,li,pre,tr")) node.after("\n");
  return fragment.textContent?.replace(/\n$/, "") ?? "";
}
