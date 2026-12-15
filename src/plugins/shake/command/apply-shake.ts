import type { ExtensionContext, SessionManager } from "@earendil-works/pi-coding-agent";
import type { ExtensionNotice } from "../../../sessions/extension-ui/ui-types.ts";
import { SHAKE_MARK } from "../plugin-identity.ts";
import { parseShakeOptions } from "./parse-options.ts";
import { planShakeEdits } from "./plan-edits.ts";
import type { ShakeDefaults } from "./shake-types.ts";

export function shake(sessionManager: SessionManager, input: string, defaults: ShakeDefaults, model: ExtensionContext["model"]): ExtensionNotice {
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
    ? { message: `Omitted ${count} entries, saving about ${tokensSaved} tokens.`, details: { reason: "shake-applied", count, tokensSaved } }
    : { details: { reason: "shake-empty" }, message: "No entries to omit." };
}
