import type { Submission, SubmitMessageRequest } from "../../../sessions/host/host-types.ts";
import { requireSource } from "../binding/require-active-source.ts";
import type { HostBindingContext } from "../host-binding-state.ts";
import { WireError } from "../../wire/create-error.ts";

export function submit(ctx: HostBindingContext, request: SubmitMessageRequest, wakeSleeping = true): Promise<Submission> {
  return ctx.parent.methods.admitInput(ctx.sessionId, () => {
    if (!wakeSleeping && ctx.parent.methods.storedSession(ctx.sessionId).sleeping) {
      throw new WireError("UNAVAILABLE", "Session is sleeping; pass wake: true (--wake in attach) to trigger it.", { submitted: false, stage: "wake" });
    }
    return requireSource(ctx).submit(request);
  }, wakeSleeping);
}
