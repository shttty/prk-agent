import type { LimitsOptions } from "../../../config/limits/limits-options.ts";
import type { WireReference } from "../wire-types.ts";
import { validateHomePath } from "../../../workspace/target-paths/validate-home-path.ts";
import { object } from "../is-record.ts";
import { keys } from "../fields/has-only-fields.ts";
import { fieldText } from "../fields/is-field-text.ts";
import { routingIdentifier } from "../fields/is-routing-identifier.ts";

export function validReference(value: unknown, limits: LimitsOptions): value is WireReference {
  if (!object(value)) return false;
  if (value.offset !== undefined && (!Number.isSafeInteger(value.offset) || Number(value.offset) < 0)) return false;
  if (value.type === "browser-upload") {
    return keys(value, ["type", "source", "offset", "path"]) && value.source === "browser"
      && fieldText(value.path, limits.referenceFieldChars) && value.path.startsWith("/");
  }
  if (value.type === "message") {
    return keys(value, ["type", "source", "offset", "text", "sessionId", "entryId", "name"]) && value.source === "user"
      && typeof value.text === "string" && Boolean(value.text.trim()) && value.text.length <= limits.referenceTextChars
      && (value.name === undefined || fieldText(value.name, limits.referenceFieldChars))
      && ((value.entryId === undefined && value.sessionId === undefined)
        || (routingIdentifier(value.entryId, limits) && routingIdentifier(value.sessionId, limits)));
  }
  if (value.type === "session") {
    return keys(value, ["type", "source", "sessionId", "name", "offset"]) && value.source === "user"
      && routingIdentifier(value.sessionId, limits) && (value.name === undefined || fieldText(value.name, limits.referenceFieldChars));
  }
  if (!keys(value, ["type", "source", "path", "text", "name", "target", "sessionId", "label", "offset"])) return false;
  if (value.type !== "target-file" && value.type !== "text") return false;
  if (value.source !== "session-target" && value.source !== "browser" && value.source !== "user") return false;
  for (const key of ["path", "text", "name", "target", "sessionId", "label"]) {
    const candidate = value[key];
    if (candidate !== undefined && !fieldText(candidate, key === "text" ? limits.referenceTextChars : limits.referenceFieldChars)) return false;
  }
  if (value.type === "target-file" && (value.source !== "session-target" || typeof value.path !== "string" || !isTargetPath(value.path))) return false;
  if (value.type === "text" && typeof value.text !== "string") return false;
  return true;
}

function isTargetPath(path: string): boolean {
  try { validateHomePath(path); return true; }
  catch { return false; }
}
