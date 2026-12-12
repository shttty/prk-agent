import type { HttpOptions } from "../../config/http/http-options.ts";
import type { IncomingMessage } from "node:http";
import { HttpError } from "./create-error.ts";
import { contentLength } from "./read-content-length.ts";

export async function readRequestBody(http: HttpOptions, request: IncomingMessage): Promise<Buffer> {
  if (request.headers["content-encoding"] !== undefined && request.headers["content-encoding"] !== "identity") {
    throw new HttpError(415, "Compressed request bodies are not supported.");
  }
  const declaredLength = contentLength(http, request);
  const chunks: Buffer[] = [];
  let size = 0;
  try {
    for await (const chunk of request.iterator({ destroyOnReturn: false })) {
      const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      size += buffer.byteLength;
      if (size > http.bodyBytes) break;
      chunks.push(buffer);
    }
  } catch {
    if (request.destroyed) throw new HttpError(400, "Request connection was aborted.");
    throw new HttpError(400, "Request body could not be read.");
  }
  if (size > http.bodyBytes) {
    // resume() only drains once the iterator has removed its readable listener.
    request.resume();
    throw new HttpError(413, "Request body exceeds the byte limit.");
  }
  if (declaredLength !== undefined && declaredLength !== size) {
    throw new HttpError(400, "Content-Length does not match the request body.");
  }
  return Buffer.concat(chunks, size);
}
