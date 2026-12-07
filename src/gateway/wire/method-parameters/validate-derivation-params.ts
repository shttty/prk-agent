import { object } from "../is-record.ts";
import { keys } from "../fields/has-only-fields.ts";
import { invalid } from "./reject-invalid-request.ts";

export function validateDerivationParams(value: { method: string }, p: Record<string, unknown>): boolean {
  if (value.method === "derivationGet") {
    if (!keys(p, [])) return invalid();
  } else if (value.method === "derivationSet") {
    if (!keys(p, ["derivation", "delegation"]) || !object(p.derivation) || typeof p.delegation !== "string") return invalid();
  } else return false;
  return true;
}
