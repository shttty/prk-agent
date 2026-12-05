import type { IncomingMessage, ServerResponse } from "node:http";
import { buildExtensionZip } from "../../browser-bridge/extension-archive/build-extension-zip.ts";
import { HttpError } from "../request/create-error.ts";

export async function downloadExtension(request: IncomingMessage, response: ServerResponse): Promise<void> {
  if (request.method !== "GET") {
    response.setHeader("Allow", "GET");
    throw new HttpError(405, "Request method is not supported.");
  }
  const zip = await buildExtensionZip();
  if (response.destroyed) return;
  response.writeHead(200, {
    "Content-Type": "application/zip",
    "Content-Disposition": 'attachment; filename="prk-browser-bridge.zip"',
    "Content-Length": zip.length,
  });
  response.end(zip);
}
