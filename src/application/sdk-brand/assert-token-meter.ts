import { WireError } from "../../gateway/wire/create-error.ts";

export async function assertTokenMeter(): Promise<void> {
  const { estimateTokens } = await import("@earendil-works/pi-coding-agent");
  try {
    const { countTokens } = await import("utok-node");
    const content = "Tool calls and return values in the context.";
    const model = { id: "gpt-4o", provider: "openai" };
    const tokens = estimateTokens({ role: "user", content, timestamp: 0 }, model);
    if (tokens !== countTokens(content, "o200k")) throw new Error("Pi returned the wrong text token count");
  } catch (error) {
    throw new WireError("CLI_ERROR", `Pi 1.10.0 token meter unavailable; reinstall dependencies and run scripts/patch-pi.mjs: ${String(error)}`);
  }
}
