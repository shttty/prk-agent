import { groupOptions } from "../document/validation/group-options.ts";
import { validateWebAddress } from "../../http/request/validate-web-address.ts";
import { DEFAULT_HTTP_OPTIONS, type HttpOptions } from "./http-options.ts";
import { parseHttpAuthOptions } from "./parse-http-auth-options.ts";

const { auth: _defaultAuth, ...SCALAR_HTTP_DEFAULTS } = DEFAULT_HTTP_OPTIONS;

export function parseHttpOptions(value: unknown): HttpOptions {
  if (value === undefined) {
    return { ...SCALAR_HTTP_DEFAULTS, auth: parseHttpAuthOptions(undefined) };
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("Invalid PRK configuration: http must be an object.");
  }
  const { auth: rawAuth, ...rest } = value as Record<string, unknown>;
  const scalar = groupOptions("http", rest, SCALAR_HTTP_DEFAULTS);
  validateWebAddress(scalar.host, scalar.port);
  return { ...scalar, auth: parseHttpAuthOptions(rawAuth) };
}
