import { estimateTokens } from "@earendil-works/pi-coding-agent";
import { placeholder } from "./placeholder.ts";

const FENCE = /^(`{3,}|~{3,})([^\r\n]*)$/u;
const XML = /^<([A-Za-z_][\w.:-]*)(?:\s+(?:[^"'<>]|"[^"\r\n]*"|'[^'\r\n]*')*)?>$/u;
const CLOSE_XML = /^<\/([A-Za-z_][\w.:-]*)>$/u;
const VOID_TAGS = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr"]);

export function omitTextBlocks(text: string, targetId: string, minimum: number): string {
  let start = 0;
  let cursor = 0;
  let output = "";
  let fence: string | undefined;
  const tags: string[] = [];
  const lines = /^.*$/gmu;
  for (const match of text.matchAll(lines)) {
    const line = match[0].trimEnd();
    const delimiter = FENCE.exec(line);
    const openingFence = delimiter?.[1];
    const closing = CLOSE_XML.exec(line)?.[1];
    let label: string | undefined;
    if (fence !== undefined) {
      if (openingFence?.startsWith(fence) && delimiter?.[2] === "") {
        fence = undefined;
        label = "code block";
      }
    } else if (!tags.length && openingFence && (openingFence[0] === "~" || !delimiter?.[2]?.includes("`"))) {
      start = match.index;
      fence = openingFence;
    } else if (closing && tags.at(-1) === closing) {
      tags.pop();
      if (!tags.length) label = "XML block";
    } else {
      const opening = line.startsWith("<") && !line.endsWith("/>") ? XML.exec(line)?.[1] : undefined;
      if (opening && !VOID_TAGS.has(opening.toLowerCase())) {
        if (!tags.length) start = match.index;
        tags.push(opening);
      }
    }
    if (label) {
      const end = match.index + match[0].length;
      const tokens = estimateTokens({ role: "user", content: text.slice(start, end), timestamp: 0 });
      if (tokens < minimum) continue;
      const marker = placeholder(label, tokens, targetId);
      if (marker.length < end - start) {
        output += text.slice(cursor, start) + marker;
        cursor = end;
      }
    }
  }
  return output + text.slice(cursor);
}
