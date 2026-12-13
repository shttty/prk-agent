import type { RootContent } from "hast";
import { refractor } from "refractor/core";
import log from "refractor/log";
import type { HighlightedLines, Segment } from "../code-types.ts";
import { gitStatusLine } from "./git-status-line.ts";

refractor.register(log);
// Keep only visible, single-line rules. In particular, dotted names need not be hosts.
const visible = new Set([
  "string", "url", "ip-address", "mac-address", "uuid", "hash", "file-path", "date", "time", "number",
]);
const logTokens = Object.fromEntries(
  Object.entries(refractor.languages.extend("log", {})).filter(([name]) => name === "level" || visible.has(name)),
);

const grammar = {
  diffstat: {
    pattern: /^[^|]+[ \t]\|[ \t]+\d+[ \t]+[+-]+\s*$/,
    inside: {
      "file-path": /^[^|]+/,
      number: /\d+/,
      added: /\++/,
      deleted: /-+/,
    },
  },
  summary: {
    pattern: /^\s*\d+ files? changed(?:, \d+ insertions?\(\+\))?(?:, \d+ deletions?\(-\))?\s*$/,
    inside: {
      added: /\d+ insertions?\(\+\)/,
      deleted: /\d+ deletions?\(-\)/,
      number: /\d+/,
    },
  },
  revision: {
    pattern: /^(?:Updating [\da-f]{4,64}\.\.[\da-f]{4,64}|commit [\da-f]{4,64}|\[[^\]]+ [\da-f]{4,64}\])(?=\s|$)/,
    inside: {
      hash: /(?<= |\.\.)[\da-f]{4,64}(?=\]|\.\.|$)/,
      info: /^(?:Updating|commit)/,
    },
  },
  // A folded tail can start at a frame or the exception, without the traceback header.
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
  relative: {
    pattern: /(?<![\w./-])(?:~|[a-z_.-][\w.-]*)\/[\w.~-][^\s|,;:(){}[\]"']*/i,
    alias: "file-path",
  },
  permissions: {
    pattern: /(?<!\S)[bcdlps-](?:[r-][w-][xsS-]){2}[r-][w-][xtT-][.+@]?(?!\S)/,
    alias: "info",
  },
  // Match the socket before Prism splits IPv6 into numbers or timestamps.
  endpoint: {
    pattern: /(?<!\S)(?:\*|::|(?:\d{1,3}\.){3}\d{1,3}|\[[\da-f]{0,4}:[\da-f]{0,4}:[\da-f:.]{0,43}(?:%[\w.-]+)?\])(?:%[\w.-]+)?:(?:\d{1,5}|\*)(?=\s|$|->|,)/i,
    inside: {
      "ip-address": /^.+(?=:)/,
      number: /[\d*]+$/,
    },
  },
  clock: { pattern: /(?<!\S)(?:[01]\d|2[0-3]):[0-5]\d(?!\S)/, alias: "time" },
  ...logTokens,
  success: /(?<![\w.-])(?:matched|active|success|successful|succeeded|passed|ok|Fast-forward|running|listening|listen|estab|established|healthy)(?![\w-]|\.\w)/i,
  failure: { pattern: /(?<![\w.-])(?:unmatched|inactive|failed|failure|fail|error|stopped|dead|unhealthy|crashed)(?![\w-]|\.\w)/i, alias: "error" },
  warning: /(?<![\w.-])(?:exited|restarting|paused|degraded)(?![\w-]|\.\w)/i,
};

const colored = new Set([
  "error", "warning", "info", "debug", "trace", "traceback", "function",
  ...visible, "success", "added", "deleted",
]);

export function tokenizeLog(text: string): HighlightedLines {
  return text.split("\n").map(line => gitStatusLine(line) ?? logLine(line));
}

function logLine(line: string): Segment[] {
  if (!line) return [];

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
