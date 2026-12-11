import { DEFAULT_HTTP_AUTH_OPTIONS, type HttpAuthOptions } from "./http-options.ts";

const TOKEN_MAX_CHARS = 1024;
const ALLOWED_KEYS = new Set(["enabled", "rotateOnStart", "token"]);

export function parseHttpAuthOptions(value: unknown): HttpAuthOptions {
  if (value === undefined) return { ...DEFAULT_HTTP_AUTH_OPTIONS };
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("Invalid PRK configuration: http.auth must be an object.");
  }
  let enabled = DEFAULT_HTTP_AUTH_OPTIONS.enabled;
  let rotateOnStart = DEFAULT_HTTP_AUTH_OPTIONS.rotateOnStart;
  let token: string | undefined;
  for (const [key, option] of Object.entries(value)) {
    if (!ALLOWED_KEYS.has(key)) throw new Error(`Invalid PRK configuration: unsupported http.auth.${key}.`);
    if (key === "enabled") {
      if (typeof option !== "boolean") throw new Error("Invalid PRK configuration: http.auth.enabled must be a boolean.");
      enabled = option;
    } else if (key === "rotateOnStart") {
      if (typeof option !== "boolean") throw new Error("Invalid PRK configuration: http.auth.rotateOnStart must be a boolean.");
      rotateOnStart = option;
    } else {
      if (typeof option !== "string" || option.length === 0 || option.length > TOKEN_MAX_CHARS || option.trim() !== option || /\p{Cc}/u.test(option)) {
        throw new Error(`Invalid PRK configuration: http.auth.token must be a non-empty string up to ${TOKEN_MAX_CHARS} characters without control characters or surrounding whitespace.`);
      }
      token = option;
    }
  }
  if (token !== undefined && rotateOnStart) {
    throw new Error("Invalid PRK configuration: http.auth.token cannot be set when http.auth.rotateOnStart is true.");
  }
  return token === undefined ? { enabled, rotateOnStart } : { enabled, rotateOnStart, token };
}
