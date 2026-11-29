import type { LimitsOptions } from "../../../config/limits/limits-options.ts";
import { keys } from "../fields/has-only-fields.ts";
import { text } from "../fields/is-text.ts";
import { routingIdentifier } from "../fields/is-routing-identifier.ts";
import { invalid } from "../method-parameters/reject-invalid-request.ts";
import { validReference } from "./validate-reference.ts";

export function validateMessageParams(p: Record<string, unknown>, limits: LimitsOptions): void {
  if (!keys(p, ["sessionId", "requestId", "message", "queue", "mode", "source", "references"]) || !routingIdentifier(p.sessionId, limits)
    || !text(p.requestId, limits.requestIdChars) || typeof p.message !== "string" || p.message.length > limits.messageChars || !p.message.trim()
    || (p.queue !== undefined && p.queue !== "steer" && p.queue !== "followUp")
    || (p.mode !== undefined && p.mode !== "auto" && p.mode !== "plain")
    || (p.source !== undefined && p.source !== "web")
    || (p.references !== undefined && (!Array.isArray(p.references) || p.references.length > limits.referencesMax || p.references.some((reference: unknown) => !validReference(reference, limits))))) return invalid();
}
