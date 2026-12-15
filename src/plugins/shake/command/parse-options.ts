import { WireError } from "../../../gateway/wire/create-error.ts";
import type { ShakeDefaults, ShakeOptions } from "./shake-types.ts";

export function parseShakeOptions(input: string, defaults: ShakeDefaults): ShakeOptions {
  const invalid = () => new WireError("INVALID_REQUEST", "Usage: /shake [images|thinking] [keep=nonnegative integer] [block=positive integer]", { reason: "shake-usage" });
  const words = input.trim().split(/\s+/u).filter(Boolean);
  const first = words[0];
  const mode = first === "images" || first === "thinking" ? first : "text";
  if (mode !== "text") words.shift();
  const options: ShakeOptions = { mode, keep: defaults.shakeKeepTokens, block: defaults.shakeBlockTokens };
  const seen = new Set<string>();
  for (const word of words) {
    const match = /^(keep|block)=(\d+)$/u.exec(word);
    const key = match?.[1];
    const value = Number(match?.[2]);
    if ((key !== "keep" && key !== "block") || seen.has(key) || !Number.isSafeInteger(value) || value < (key === "keep" ? 0 : 1)) throw invalid();
    seen.add(key);
    options[key] = value;
  }
  return options;
}
