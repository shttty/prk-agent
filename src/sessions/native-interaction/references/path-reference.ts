import { WireError } from "../../../gateway/wire/create-error.ts";
import type { WireReference } from "../../../gateway/wire/wire-types.ts";
import type { NativeTarget } from "../native-types.ts";

export function pathReference(reference: Extract<WireReference, { type: "target-file" }>, target: NativeTarget): string {
  if (!target.target) throw new WireError("INVALID_REQUEST", "Target-file references are available only for a session with an explicit target.", { reason: "reference-unavailable" });
  if (reference.target !== target.target || reference.sessionId !== target.sessionId) throw new WireError("INVALID_REQUEST", "Target-file reference must match the session's exact target identity and session.", { reason: "reference-mismatch" });
  return reference.path;
}
