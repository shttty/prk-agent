import type { LimitsOptions } from "../../../config/limits/limits-options.ts";
import { keys } from "../fields/has-only-fields.ts";
import { text } from "../fields/is-text.ts";
import { routingIdentifier } from "../fields/is-routing-identifier.ts";
import { invalid } from "../method-parameters/reject-invalid-request.ts";
import { validReference } from "./validate-reference.ts";

export function validateMessageParams(p: Record<string, unknown>, limits: LimitsOptions): void {
  if (!keys(p, ["sessionId", "requestId", "message", "queue", "mode", "source", "references"]) || !routingIdentifier(p.sessionId, limits)
    || !text(p.requestId, limits.requestIdChars) || typeof p.message !== "string" || p.message.length > limits.messageChars
    || (p.queue !== undefined && p.queue !== "steer" && p.queue !== "followUp")
    || (p.mode !== undefined && p.mode !== "auto" && p.mode !== "plain")
    || (p.source !== undefined && p.source !== "web")) return invalid();
  const refs = p.references === undefined ? [] : p.references;
  if (!Array.isArray(refs) || refs.length > limits.referencesMax) return invalid();
  let previous = 0;
  let uploaded = false;
  for (const [index, ref] of refs.entries()) {
    if (!validReference(ref, limits)) return invalid();
    // Each object occupies one position, independent of the length of its display label.
    const position = ref.offset === undefined ? p.message.length : ref.offset - index;
    if (position < previous || position > p.message.length || /[\uDC00-\uDFFF]/u.test(p.message.charAt(position))) return invalid();
    previous = position;
    uploaded ||= ref.type === "browser-upload";
  }
  if (!uploaded && !p.message.trim()) return invalid();
}
