import { Buffer } from "node:buffer";
import type { LimitsOptions } from "../../../config/limits/limits-options.ts";
import { keys } from "../fields/has-only-fields.ts";
import { fieldText } from "../fields/is-field-text.ts";
import { routingIdentifier } from "../fields/is-routing-identifier.ts";
import { WireError } from "../create-error.ts";
import { invalid } from "./reject-invalid-request.ts";

const maxMessageBytes = 16 * 1024;

export function validateTriggerParams(params: Record<string, unknown>, limits: LimitsOptions): void {
  const { sessionId, root, source, event, message, wake } = params;
  if (!keys(params, ["sessionId", "root", "source", "event", "message", "wake"])
    || (sessionId === undefined ? root !== true : root !== undefined || !routingIdentifier(sessionId, limits))
    || !fieldText(source, limits.identityChars) || !fieldText(event, limits.identityChars)
    || (wake !== undefined && typeof wake !== "boolean")
    || typeof message !== "string" || !message.trim()) return invalid();
  if (Buffer.byteLength(message, "utf8") > maxMessageBytes) {
    throw new WireError("INVALID_REQUEST", "Hook message exceeds its 16 KiB UTF-8 limit.");
  }
}
