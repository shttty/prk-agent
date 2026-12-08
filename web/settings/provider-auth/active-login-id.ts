import { RequestError } from "../../workbench/store/requests/request-error.ts";

/** The login already running for a provider, as a 409 `CONFLICT` reply to starting another one names it. */
export function activeLoginId(error: unknown): string | null {
  if (!(error instanceof RequestError) || error.code !== "CONFLICT") return null;
  const id = error.details?.activeLoginId;
  return typeof id === "string" ? id : null;
}
