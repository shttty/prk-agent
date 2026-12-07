import { parseDerivationChange } from "../../../config/derivation/parse-change.ts";
import { WireError } from "../create-error.ts";
import { keys } from "../fields/has-only-fields.ts";
import { invalid } from "./reject-invalid-request.ts";

export function validateDerivationParams(value: { method: string }, p: Record<string, unknown>): boolean {
  if (value.method === "derivationGet") {
    if (!keys(p, [])) return invalid();
  } else if (value.method === "derivationSet") {
    try { parseDerivationChange(p); }
    catch (error) { throw new WireError("INVALID_REQUEST", error instanceof Error ? error.message : "Invalid derivation configuration."); }
  } else return false;
  return true;
}
