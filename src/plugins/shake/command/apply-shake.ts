import type { ExtensionContext, SessionManager } from "@earendil-works/pi-coding-agent";
import { SHAKE_MARK } from "../plugin-identity.ts";
import { parseShakeOptions } from "./parse-options.ts";
import { planShakeEdits } from "./plan-edits.ts";
import type { ShakeDefaults } from "./shake-types.ts";

export function shake(sessionManager: SessionManager, input: string, defaults: ShakeDefaults, model: ExtensionContext["model"]) {
  const options = parseShakeOptions(input, defaults);
  const edits = planShakeEdits(sessionManager, options, model);
  const count = edits.length;
  const tokensSaved = edits.reduce((sum, edit) => sum + edit.tokensSaved, 0);
  if (count) {
    for (const { targetId, replacement } of edits) sessionManager.appendContextEdit(targetId, replacement);
    sessionManager.appendCustomEntry(SHAKE_MARK, { count, tokensSaved });
  }
  console.error(`[${new Date().toISOString()}] Session ${sessionManager.getSessionId()}: shake ${options.mode}, omitted ${count} entries (~${tokensSaved} tokens).`);
  return count
    ? { code: "SHAKE_APPLIED", message: `Omitted ${count} entries, saving about ${tokensSaved} tokens.`, details: { count, tokensSaved } }
    : { code: "SHAKE_EMPTY", message: "No entries to omit." };
}
