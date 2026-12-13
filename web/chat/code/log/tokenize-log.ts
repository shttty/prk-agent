import type { RootContent } from "hast";
import { refractor } from "refractor/core";
import log from "refractor/log";
import type { HighlightedLines, Segment } from "../code-types.ts";
import { gitStatusLine } from "./git-status-line.ts";

refractor.register(log);
const logTokens = refractor.languages.extend("log", {});
delete logTokens.operator;
delete logTokens.punctuation;

// Reuse Prism's vocabulary only at the start of a record. ISO dates include the T before the hour.
const logPrefixes = Object.entries(logTokens)
  .filter(([name]) => name === "level" || name === "date" || name === "time")
  .flatMap(([, rules]) => rules)
  .map(rule => {
    const pattern: RegExp = rule instanceof RegExp ? rule : rule.pattern;
    return new RegExp(String.raw`^\s*(?:[[(]\s*)?(?:${pattern.source})(?=$|[\s:|\])]|(?<=T)\d)`, pattern.flags);
  });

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
const prefixes = [grammar.traceback, grammar.frame.pattern, grammar.error, ...logPrefixes];

const colored = new Set([
  "error", "warning", "info", "debug", "trace", "traceback", "function",
  "date", "time", "number", "file-path", "string", "url", "ip-address", "mac-address", "domain",
]);

export function tokenizeLog(text: string): HighlightedLines {
  return text.split("\n").map(line => gitStatusLine(line) ?? logLine(line));
}

function logLine(line: string): Segment[] {
  if (!line || !prefixes.some(pattern => pattern.test(line))) return [];

  const segments: Segment[] = [];
  visit(refractor.highlight(line, grammar).children);
  return segments;

  function visit(nodes: RootContent[], className = "") {
    for (const node of nodes) {
      if (node.type === "element") {
        const role = node.properties.className?.find(name => colored.has(name));
        visit(node.children, role ? `pi-log-${role}` : className);
      } else if (node.type === "text" && node.value) {
        const previous = segments.at(-1);
        if (previous && previous[1] === className) previous[0] += node.value;
        else segments.push([node.value, className]);
      }
    }
  }
}
