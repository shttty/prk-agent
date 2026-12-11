import type { IncomingMessage } from "node:http";

export function isSecureRequest(request: IncomingMessage): boolean {
  if ("encrypted" in request.socket && request.socket.encrypted === true) return true;
  const forwarded = request.headers["x-forwarded-proto"];
  const raw = Array.isArray(forwarded) ? forwarded[0] : forwarded;
  if (!raw) return false;
  return raw.split(",", 1)[0]?.trim().toLowerCase() === "https";
}
