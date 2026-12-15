import type { Element, ElementContent, Root, Text } from "hast";

// Keep dotted versions and hyphenated IDs whole. A location only counts after a file name.
const CHANGE = /(\+\d+)([ \t]*\/[ \t]*|[ \t]+)(-\d+)/;
const TARGET = /((?:[a-z]:(?=[/\\]))?[\w./\\@~+-]*\w)((?::\d+(?::\d+)?|#L\d+(?:C\d+)?)(?:-L?\d+)?)?/;
const REFERENCE = new RegExp(String.raw`(?<![\w./\\@#+~-])(?:${CHANGE.source}|${TARGET.source})(?![\w/\\@+-]|\.\w)`, "gi");
const FILE = /\.(?:[cm]?[jt]sx?|css|html?|py|rs|go|java|sh|mdx?|jsonc?|toml|ya?ml|sql|xml|svg|patch|diff)$/i;
const COMMIT = /^(?:[a-f\d]{7,12}|[a-f\d]{40}|[a-f\d]{64})$/i;

/** Rehype runs after GFM has resolved links and put block code under pre. */
export function highlightResultReferences() {
  return (tree: Root) => {
    for (const child of tree.children) if (child.type === "element") decorate(child);
  };
}

function decorate(node: Element) {
  if (node.tagName === "pre" || node.tagName === "a") return;
  node.children = node.children.flatMap<ElementContent>(child => {
    if (child.type === "text") return highlight(child, node.tagName === "code");
    if (child.type === "element") decorate(child);
    return child;
  });
}

function highlight(text: Text, inline: boolean) {
  const parts: ElementContent[] = [];
  const { value } = text;
  let start = 0;
  for (const match of value.matchAll(REFERENCE)) {
    const [full, added, separator, deleted, token = "", location] = match;
    const commit = !location && COMMIT.test(token) && /[a-f]/i.test(token)
      // eslint-disable-next-line no-restricted-syntax -- Recognize commit references in message content.
      && (inline || /\d/.test(token) || token.length > 7 || /(?:commit|提交)[:： ]*$/i.test(value.slice(0, match.index)));
    if (!added && !commit && !isPath(token, location)) continue;
    if (start < match.index) parts.push({ type: "text", value: value.slice(start, match.index) });
    if (added && separator && deleted) {
      parts.push(span("add", added), { type: "text", value: separator }, span("del", deleted));
    } else if (commit) {
      parts.push(span("commit", token));
    } else {
      parts.push(span("path", token));
      if (location) parts.push(span("location", location));
    }
    start = match.index + full.length;
  }
  if (!start) return text;
  if (start < value.length) parts.push({ type: "text", value: value.slice(start) });
  return parts;
}

function isPath(token: string, location?: string) {
  if (token.includes("//")) return false;
  if (/^(?:[a-z]:|~|\.{0,2})[/\\]/i.test(token)) return true;
  if (location && /[/\\]/.test(token)) return true;
  return FILE.test(token) || ((location || /[/\\]/.test(token)) && /\.[a-z]\w*$/i.test(token));
}

function span(kind: string, value: string): Element {
  return { type: "element", tagName: "span", properties: { className: [`pi-peer-${kind}`] }, children: [{ type: "text", value }] };
}
