import type { NativeCode, WireParams } from "../../../../src/gateway/wire/web-types.ts";
import { RequestError } from "../requests/request-error.ts";

/** The code a refused native request names in `details.reason`, with its other scalar details as parameters. */
export function nativeRequestFailure(error: unknown): { code?: NativeCode; params?: WireParams } {
  if (!(error instanceof RequestError) || typeof error.details?.reason !== "string") return {};
  const { reason, ...details } = error.details;
  const params = Object.fromEntries(Object.entries(details).filter((entry): entry is [string, string | number] => typeof entry[1] === "string" || typeof entry[1] === "number"));
  // Boundary: the reason came off the wire; unknown codes render as a plain failure.
  return { code: reason as NativeCode, params };
}
