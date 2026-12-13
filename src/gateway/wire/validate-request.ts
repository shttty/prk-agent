import type { LimitsOptions } from "../../config/limits/limits-options.ts";
import type { Request } from "./wire-types.ts";
import { encodeRequest } from "./encode-request.ts";

export function validateRequest(value: unknown, limits?: LimitsOptions): Request {
  return encodeRequest(value, limits).value;
}
