import type { LimitsOptions } from "../../../config/limits/limits-options.ts";
import { isCapabilitySwitches } from "../../../config/capabilities/is-capability-switches.ts";
import { keys } from "../fields/has-only-fields.ts";
import { invalid } from "./reject-invalid-request.ts";

const MAIN_FIELDS = ["delegation", "model", "thinkingLevel", "defaultCwd", "capabilities", "defaultSubscribe", "instructions"] as const;

export function validateMainParams(value: { method: string }, p: Record<string, unknown>, limits: LimitsOptions): boolean {
  if (value.method === "mainSpaceGet") {
    if (!keys(p, [])) return invalid();
  } else if (value.method === "mainSpaceSet") {
    if (!keys(p, MAIN_FIELDS)) return invalid();
    if (p.delegation !== undefined && typeof p.delegation !== "string") return invalid();
    if (p.model !== undefined && typeof p.model !== "string") return invalid();
    if (p.thinkingLevel !== undefined && typeof p.thinkingLevel !== "string") return invalid();
    if (p.defaultCwd !== undefined && (typeof p.defaultCwd !== "string" || p.defaultCwd.length > limits.cwdChars)) return invalid();
    if (p.capabilities !== undefined && !isCapabilitySwitches(p.capabilities)) return invalid();
    if (p.defaultSubscribe !== undefined && typeof p.defaultSubscribe !== "boolean") return invalid();
    if (p.instructions !== undefined && typeof p.instructions !== "string") return invalid();
  } else return false;
  return true;
}
