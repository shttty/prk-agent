import { Buffer } from "node:buffer";
import { WireError } from "../../../gateway/wire/create-error.ts";
import type { ExtendedSendRequest } from "../../../gateway/wire/wire-types.ts";
import type { LimitsOptions } from "../../../config/limits/limits-options.ts";
import type { ReferencesOptions } from "../../../config/references/references-options.ts";
import type { NativeTarget } from "../native-types.ts";
import { TEXT_TYPES } from "../native-constants.ts";
import { pathReference } from "../references/path-reference.ts";
import { sessionSnapshot } from "../references/session-snapshot.ts";
import { formatTaskInput } from "../../../../shared/task-input/format-task-input.ts";
import { formatAttachmentReferences } from "../../../../shared/attachment-references/format-attachment-references.ts";

export async function prepareInput(target: NativeTarget, request: ExtendedSendRequest, limits: LimitsOptions, referencesOptions: ReferencesOptions): Promise<{ message: string }> {
  let total = 0;
  const textParts: string[] = [];
  const references = request.references ?? [];
  const sessions = references.filter((ref) => ref.type === "session");
  if (sessions.some((ref) => ref.sessionId === target.sessionId) || new Set(sessions.map((ref) => ref.sessionId)).size !== sessions.length) {
    throw new WireError("INVALID_REQUEST", "Session references must be distinct and cannot include the receiving session.", { reason: "session-references-invalid" });
  }
  const budget = sessions.length <= 4 ? 16_384 : Math.floor(65_536 / sessions.length);
  for (const reference of references) {
    if (reference.type === "session") {
      const { label, manager } = target.readSessionReference(reference.sessionId);
      const snapshot = sessionSnapshot(reference.sessionId, label, manager, budget);
      total += Buffer.byteLength(snapshot, "utf8");
      textParts.push(snapshot);
    } else if (reference.type === "target-file") {
      const path = pathReference(reference, target);
      if (!target.readReference) throw new WireError("INVALID_REQUEST", "Target-file reference content is unavailable for this exact target session.", { reason: "reference-unavailable" });
      const loaded = await target.readReference(path);
      const pathMatches = path.startsWith("~/") ? loaded.path.startsWith("/") && loaded.path.endsWith(path.slice(1)) : loaded.path === path;
      if (!pathMatches || !(TEXT_TYPES as readonly string[]).includes(loaded.type) || Buffer.byteLength(loaded.content, "utf8") > referencesOptions.maxBytes) throw new WireError("INVALID_REQUEST", "Target-file reference must resolve to bounded text content at send time.", { reason: "reference-content-invalid", limit: referencesOptions.maxBytes });
      total += Buffer.byteLength(loaded.content, "utf8");
      textParts.push(`[target-file target=${JSON.stringify(target.target)} session=${JSON.stringify(target.sessionId)} path=${JSON.stringify(loaded.path)}]\n${loaded.content}\n[/target-file]`);
    } else if (reference.type === "browser-upload") {
      textParts.push(formatAttachmentReferences("", [reference.path]));
    } else if (reference.type === "message") {
      const bytes = Buffer.byteLength(reference.text, "utf8");
      total += bytes;
      textParts.push(`[reference-text name=${JSON.stringify(reference.name ?? "reference")} bytes=${bytes}]\n${reference.text}\n[/reference-text]`);
    } else throw new WireError("INVALID_REQUEST", "Unsupported input reference.", { reason: "reference-unsupported" });
    if (total > limits.inputBytes) throw new WireError("INVALID_REQUEST", `Combined reference content exceeds the ${limits.inputBytes} byte input bound.`, { reason: "references-too-large", limit: limits.inputBytes });
  }
  const message = formatTaskInput(request.message, references, textParts);
  const augmentedBytes = Buffer.byteLength(message, "utf8");
  if (augmentedBytes > limits.augmentedMessageBytes) throw new WireError("INVALID_REQUEST", `Augmented message content exceeds the ${limits.augmentedMessageBytes} byte native input bound.`, { reason: "message-too-large", limit: limits.augmentedMessageBytes });
  if (augmentedBytes + total > limits.inputBytes) throw new WireError("INVALID_REQUEST", `Combined framed message content exceeds the ${limits.inputBytes} byte Gateway input limit.`, { reason: "input-too-large", limit: limits.inputBytes });
  return { message };
}
