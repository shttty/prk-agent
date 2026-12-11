import type { ListenerContext } from "./listener-state.ts";
import type { IncomingMessage } from "node:http";
import { HttpError } from "../request/create-error.ts";
import { isSecureRequest } from "../auth/is-secure-request.ts";

export interface BrowserValidationOptions {
  readonly allowCrossSiteNavigation?: boolean;
}

export function validateBrowserRequest(
  ctx: ListenerContext,
  request: IncomingMessage,
  mutation: boolean,
  options: BrowserValidationOptions = {},
): void {
  const scheme = isSecureRequest(request) ? "https" : "http";
  let expectedOrigin = scheme === "https" ? `https://${ctx.authority}` : ctx.origin;
  let expectedAuthority = ctx.authority;
  if (ctx.host === "0.0.0.0" || ctx.host === "::") {
    let requested: URL;
    try {
      if (!request.headers.host) throw new Error("Missing Host");
      requested = new URL(`${scheme}://${request.headers.host}`);
    } catch {
      throw new HttpError(400, "Invalid Host header.");
    }
    if (requested.username || requested.password || requested.pathname !== "/" || requested.search || requested.hash) {
      throw new HttpError(400, "Invalid Host header.");
    }
    expectedOrigin = requested.origin;
    expectedAuthority = request.headers.host;
  }
  if (request.headers.host !== expectedAuthority) throw new HttpError(403, "Host header does not match the private web listener.");
  const suppliedOrigin = request.headers.origin;
  if (suppliedOrigin !== undefined && suppliedOrigin !== expectedOrigin) throw new HttpError(403, "Origin is not allowed.");
  if (mutation && suppliedOrigin !== expectedOrigin) throw new HttpError(403, "Mutating requests require the exact workbench Origin.");
  if (request.headers["sec-fetch-site"] === "cross-site") {
    const topLevelNavigation = options.allowCrossSiteNavigation === true
      && (request.method === "GET" || request.method === "HEAD")
      && request.headers["sec-fetch-mode"] === "navigate"
      && request.headers["sec-fetch-dest"] === "document";
    if (!topLevelNavigation) throw new HttpError(403, "Cross-origin requests are not allowed.");
  }
}
