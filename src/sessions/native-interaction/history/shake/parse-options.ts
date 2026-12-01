import type { SessionOptions } from "../../../../config/session/session-options.ts";
import { WireError } from "../../../../gateway/wire/create-error.ts";
import type { ShakeOptions } from "./shake-types.ts";

export function parseShakeOptions(args: Record<string, unknown> | undefined, defaults: SessionOptions): ShakeOptions {
  const input = args?.input;
  const invalid = () => new WireError("INVALID_REQUEST", "用法：/shake [images|thinking] [keep=非负整数] [block=正整数]");
  if (args && (Object.keys(args).some((key) => key !== "input") || (input !== undefined && typeof input !== "string"))) throw invalid();
  const words = typeof input === "string" ? input.trim().split(/\s+/u).filter(Boolean) : [];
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
