import type { RootContent } from "hast";
import { refractor } from "refractor/core";
import log from "refractor/log";
import type { HighlightedLines, Segment } from "../code-types.ts";

refractor.register(log);
const logTokens = refractor.languages.extend("log", {});
delete logTokens.operator;
delete logTokens.punctuation;

// A folded tail can start at a frame or the exception, without the traceback header.
const grammar = {
  traceback: /^Traceback \(most recent call last\):/m,
  frame: {
    pattern: /^[ \t]*File ".+", line \d+(?:, in .+)?$/m,
    inside: {
      "file-path": /(?<=File ").+(?=", line )/,
      number: /(?<=, line )\d+/,
      function: /(?<=, in ).+$/,
    },
  },
  error: /^(?:\w+\.)*(?:(?:[A-Z]\w*)?(?:Error|Exception(?:Group)?|Warning)|KeyboardInterrupt|SystemExit|GeneratorExit|Stop(?:Async)?Iteration)(?=:|$)/m,
  ...logTokens,
};

const colored = new Set([
  "error", "warning", "info", "debug", "trace", "traceback", "function",
  "date", "time", "number", "file-path", "string", "url", "ip-address", "mac-address", "domain",
]);

export function tokenizeLog(text: string): HighlightedLines {
  let line: Segment[] = [];
  const lines = [line];
  visit(refractor.highlight(text, grammar).children);
  return lines;

  function visit(nodes: RootContent[], className = "") {
    for (const node of nodes) {
      if (node.type === "element") {
        const role = node.properties.className?.find(name => colored.has(name));
        visit(node.children, role ? `pi-log-${role}` : className);
      } else if (node.type === "text") {
        for (const [index, part] of node.value.split("\n").entries()) {
          if (index) {
            line = [];
            lines.push(line);
          }
          if (!part) continue;
          const previous = line.at(-1);
          if (previous && previous[1] === className) previous[0] += part;
          else line.push([part, className]);
        }
      }
    }
  }
}
