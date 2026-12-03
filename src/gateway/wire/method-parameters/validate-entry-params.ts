import { ENTRY_ID_PATTERN } from "../../../../shared/entry-bindings/entry-identity.ts";
import type { LimitsOptions } from "../../../config/limits/limits-options.ts";
import { keys } from "../fields/has-only-fields.ts";
import { label } from "../fields/is-label.ts";
import { routingIdentifier } from "../fields/is-routing-identifier.ts";
import { invalid } from "./reject-invalid-request.ts";

const entryId = new RegExp(ENTRY_ID_PATTERN);

export function validateEntryParams({ method }: { method: string }, p: Record<string, unknown>, limits: LimitsOptions): boolean {
  if (method === "entry_list") {
    if (!keys(p, [])) return invalid();
  } else if (method === "entry_check_in" || method === "entry_bind" || method === "entry_rename") {
    if (typeof p.entryId !== "string" || !entryId.test(p.entryId)) return invalid();
    if (method === "entry_check_in") {
      if (!keys(p, ["entryId", "kind", "label"]) || typeof p.kind !== "string" || p.kind !== p.entryId.split(":", 1)[0]
        || (p.label !== undefined && !label(p.label, limits))) return invalid();
    } else if (method === "entry_bind") {
      if (!keys(p, ["entryId", "sessionId"]) || (p.sessionId !== null && !routingIdentifier(p.sessionId, limits))) return invalid();
    } else if (!keys(p, ["entryId", "label"]) || !label(p.label, limits)) return invalid();
  } else return false;
  return true;
}
