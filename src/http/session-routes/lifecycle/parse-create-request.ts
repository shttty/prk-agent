import type { LimitsOptions } from "../../../config/limits/limits-options.ts";
import { nativeRequest } from "../../request/validate-wire-params.ts";

export function createSessionRequest(limits: LimitsOptions, body: Record<string, unknown>) {
  return nativeRequest(limits, body, "createSession");
}
