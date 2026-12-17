import { isDeepStrictEqual } from "node:util";
import { parse } from "smol-toml";
import { dropBindingOption } from "./drop-binding-option.mjs";

export function removeBindingLimit(text) {
  const config = parse(text);
  if (!dropBindingOption(config)) return { config, text };

  // Try one assignment at a time: a comment, another table or a multiline string may contain the same key.
  const assignment = /(?:(?:limits|"limits"|'limits')[ \t]*\.[ \t]*)?(?:bindingMessageChars|"bindingMessageChars"|'bindingMessageChars')[ \t]*=[ \t]*[+\w.-]+/gu;
  for (const match of text.matchAll(assignment)) {
    const left = text.slice(0, match.index);
    const right = text.slice(match.index + match[0].length);
    const candidate = /^[ \t]*,/u.test(right) ? left + right.replace(/^[ \t]*,/u, "") : left.replace(/,[ \t]*$/u, "") + right;
    let parsed;
    try { parsed = parse(candidate); } catch { continue; }
    if (isDeepStrictEqual(parsed, config) || (!Object.keys(config.limits).length && !Object.hasOwn(parsed, "limits")
      && isDeepStrictEqual({ ...parsed, limits: config.limits }, { ...config }))) {
      return { config: parsed, text: candidate };
    }
  }
  throw new Error("Cannot isolate limits.bindingMessageChars in config.toml; put it on a separate line under [limits] before retrying");
}
