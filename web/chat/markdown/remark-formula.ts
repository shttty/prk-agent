import type { Extension } from "mdast-util-from-markdown";
import type { State, Tokenizer } from "micromark-util-types";
import type { Processor } from "unified";

declare module "micromark-util-types" {
  interface TokenTypeMap { chatFormula: "chatFormula"; formulaBreak: "formulaBreak"; formulaLine: "formulaLine" }
  interface Token { formulaMode?: "inline" | "display" }
}

// Recognize delimiters before CommonMark escapes \( and \[ or resolves TeX underscores as emphasis.
export function remarkFormula(this: Processor) {
  const formula = { tokenize };
  this.data("micromarkExtensions", [...this.data("micromarkExtensions") ?? [], { text: { 92: formula, 36: formula } }]);
  this.data("fromMarkdownExtensions", [...this.data("fromMarkdownExtensions") ?? [], syntax]);
}

const syntax: Extension = {
  enter: {
    chatFormula(token) {
      const value = this.sliceSerialize(token);
      this.enter({ type: "inlineCode", value, data: {
        hName: "span", hProperties: { className: ["chat-formula"], dataFormula: token.formulaMode }, hChildren: [{ type: "text", value }],
      } }, token);
    },
  },
  exit: { chatFormula(token) { this.exit(token); } },
};

const slash = 92, dollar = 36, backtick = 96;
const tokenize: Tokenizer = (effects, ok, nok) => {
  let marker: number;
  let end: number;
  // A lone dollar can also introduce a price. Keep tight delimiters on one line.
  let space = false;
  let startsWithDigit = false;
  const inline: State = code => {
    if (code === null || code < -2 || code === backtick) return nok(code);
    if (code === dollar) {
      if (space) return nok(code);
      effects.consume(code);
      effects.exit("formulaLine");
      effects.exit("chatFormula").formulaMode = "inline";
      return next => digit(next) || (startsWithDigit && next !== null && /[a-zA-Z\\]/.test(String.fromCharCode(next))) ? nok(next) : ok(next);
    }
    space = code <= 32;
    effects.consume(code);
    if (code !== slash) return inline;
    return next => {
      if (next === null || next < -2 || next === backtick) return nok(next);
      effects.consume(next);
      return inline;
    };
  };
  const body: State = code => {
    // Preserve incomplete input verbatim without eating the next Markdown code span.
    if (code === null || code === backtick) {
      effects.exit("formulaLine");
      effects.exit("chatFormula");
      return ok(code);
    }
    // micromark needs a distinct leaf event for every line break in a text construct.
    if (code < -2) {
      effects.exit("formulaLine");
      effects.enter("formulaBreak");
      effects.consume(code);
      effects.exit("formulaBreak");
      effects.enter("formulaLine");
      return body;
    }
    effects.consume(code);
    return code === marker ? closing : code === slash ? escaped : body;
  };
  const escaped: State = code => {
    if (code === null || code < -2) return body(code);
    effects.consume(code);
    return body;
  };
  const closing: State = code => {
    if (code !== end) return marker === slash ? escaped(code) : body(code);
    effects.consume(code);
    effects.exit("formulaLine");
    effects.exit("chatFormula").formulaMode = end === 41 ? "inline" : "display";
    return ok;
  };
  return first => {
    if (first === null) return nok(first);
    marker = first;
    effects.enter("chatFormula");
    effects.enter("formulaLine");
    effects.consume(first);
    return second => {
      if (marker === dollar && second === dollar) end = dollar;
      else if (marker === dollar && second !== null && second > 32) {
        startsWithDigit = digit(second);
        return inline(second);
      }
      else if (marker === slash && second === 40) end = 41;
      else if (marker === slash && second === 91) end = 93;
      else return nok(second);
      effects.consume(second);
      return body;
    };
  };
};

function digit(code: number | null) {
  return code !== null && code >= 48 && code <= 57;
}
