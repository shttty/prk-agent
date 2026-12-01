import { SHAKE_MARK } from "../../../history/shake-constants.ts";
import type { NativeActionRequest } from "../../../../gateway/wire/wire-types.ts";
import type { NativeContext, NativeTarget } from "../../native-types.ts";
import { requireIdle } from "../../dispatch/require-idle-session.ts";
import { result } from "../../dispatch/format-action-result.ts";
import { parseShakeOptions } from "./parse-options.ts";
import { planShakeEdits } from "./plan-edits.ts";

export function shake(ctx: NativeContext, target: NativeTarget, request: NativeActionRequest) {
  const { sessionManager } = requireIdle(target);
  const options = parseShakeOptions(request.args, ctx.sessionOptions);
  const edits = planShakeEdits(sessionManager, options);
  const count = edits.length;
  const tokensSaved = edits.reduce((sum, edit) => sum + edit.tokensSaved, 0);
  if (count) {
    for (const { targetId, replacement } of edits) sessionManager.appendContextEdit(targetId, replacement);
    sessionManager.appendCustomEntry(SHAKE_MARK, { count, tokensSaved });
  }
  console.error(`[${new Date().toISOString()}] Session ${target.sessionId}: shake ${options.mode}, omitted ${count} entries (~${tokensSaved} tokens).`);
  return result(request, "completed", count ? `盖了 ${count} 条，约省 ${tokensSaved.toLocaleString("en-US")} token` : "没有可剪的", { count, tokensSaved });
}
