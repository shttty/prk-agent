import type { IncomingMessage } from "node:http";
import { HttpError } from "./create-error.ts";
import { rejectPathTraversal } from "./reject-path-traversal.ts";

export function parseRawUrl(request: IncomingMessage, origin: string): URL {
  const rawUrl = request.url ?? "/";
  rejectPathTraversal(rawUrl);
  let parsed: URL;
  try {
    parsed = new URL(rawUrl, origin);
  } catch {
    throw new HttpError(400, "Request URL is invalid.");
  }
  if (parsed.origin !== origin) throw new HttpError(403, "Request URL origin is not allowed.");
  return parsed;
}
