import { createReadStream } from "node:fs";
import { realpath, stat } from "node:fs/promises";
import type { IncomingMessage, ServerResponse } from "node:http";
import { resolve, sep } from "node:path";
import mime from "mime";
import type { ListenerContext } from "../listener/listener-state.ts";
import { HttpError } from "../request/create-error.ts";
import { isAssetPath } from "./is-asset-path.ts";

const UTF8_MIME_TYPES = new Set([
  "application/javascript",
  "application/json",
  "application/manifest+json",
  "image/svg+xml",
  "text/javascript",
]);

export async function serveStaticUi(ctx: ListenerContext, request: IncomingMessage, response: ServerResponse, url: URL): Promise<void> {
  if (request.method !== "GET" && request.method !== "HEAD") {
    response.setHeader("Allow", "GET, HEAD");
    throw new HttpError(405, "Request method is not supported.");
  }
  const decoded = decodeStaticPath(url.pathname);
  const root = await resolveUiRoot(ctx.uiDir);
  const directPath = decoded === "/" ? "/index.html" : decoded;
  const direct = await resolveContainedFile(root, directPath);
  if (direct) {
    await sendFile(request, response, direct.filePath, direct.size, directPath, ctx.auth.enabled);
    return;
  }
  if (isAssetPath(directPath)) throw new HttpError(404, "Static asset not found.");
  const index = await resolveContainedFile(root, "/index.html");
  if (!index) {
    throw new HttpError(503, `Web UI assets not found in ${ctx.uiDir}. Build web/ or start with --no-ui.`);
  }
  await sendFile(request, response, index.filePath, index.size, "/index.html", ctx.auth.enabled);
}

function decodeStaticPath(pathname: string): string {
  let decoded: string;
  try { decoded = decodeURIComponent(pathname); }
  catch { throw new HttpError(400, "Request path is invalid."); }
  if (decoded.includes("\0") || decoded.includes("\\") || decoded.split("/").some((segment) => segment === "..")) {
    throw new HttpError(400, "Request path is invalid.");
  }
  return decoded;
}

async function resolveUiRoot(uiDir: string): Promise<string> {
  try { return await realpath(uiDir); }
  catch {
    throw new HttpError(503, `Web UI assets not found in ${uiDir}. Build web/ or start with --no-ui.`);
  }
}

async function resolveContainedFile(root: string, webPath: string): Promise<{ readonly filePath: string; readonly size: number } | undefined> {
  const candidate = resolve(root, `.${webPath}`);
  if (candidate !== root && !candidate.startsWith(root + sep)) {
    throw new HttpError(403, "Path escapes UI directory.");
  }
  let resolved: string;
  try { resolved = await realpath(candidate); }
  catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code === "ENOENT" || code === "ENOTDIR") return undefined;
    throw error;
  }
  if (resolved !== root && !resolved.startsWith(root + sep)) {
    throw new HttpError(403, "Path escapes UI directory.");
  }
  const info = await stat(resolved);
  return info.isFile() ? { filePath: resolved, size: info.size } : undefined;
}

async function sendFile(request: IncomingMessage, response: ServerResponse, filePath: string, size: number, webPath: string, authEnabled: boolean): Promise<void> {
  const contentType = formatContentType(filePath);
  const immutable = webPath.startsWith("/assets/");
  const cacheControl = immutable ? `${authEnabled ? "private" : "public"}, max-age=31536000, immutable` : "no-cache";
  const headers: Record<string, string | number> = {
    "Content-Type": contentType,
    "Content-Length": size,
    "Cache-Control": cacheControl,
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
  };
  if (contentType.startsWith("text/html")) headers["X-Frame-Options"] = "DENY";
  response.writeHead(200, headers);
  if (request.method === "HEAD") {
    response.end();
    return;
  }
  await new Promise<void>((resolveStream, rejectStream) => {
    const stream = createReadStream(filePath);
    const onClose = () => {
      stream.destroy();
      resolveStream();
    };
    const onFinish = () => {
      response.off("close", onClose);
      resolveStream();
    };
    response.once("close", onClose);
    response.once("finish", onFinish);
    stream.once("error", (error) => {
      response.off("close", onClose);
      response.off("finish", onFinish);
      rejectStream(error);
    });
    stream.pipe(response);
  });
}

function formatContentType(filePath: string): string {
  const detected = mime.getType(filePath) ?? "application/octet-stream";
  if (detected.startsWith("text/") || UTF8_MIME_TYPES.has(detected)) return `${detected}; charset=utf-8`;
  return detected;
}
