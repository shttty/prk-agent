import { WireError } from "../../gateway/wire/create-error.ts";
import type { LimitsOptions } from "../../config/limits/limits-options.ts";
import { absolutePath } from "../target-paths/absolute-path.ts";

export function validateRequest(method: string, value: unknown, limits: LimitsOptions): Record<string, unknown> {
  const invalid = (): never => { throw new WireError("INVALID_REQUEST", "Invalid target file request."); };
  if (!value || typeof value !== "object" || Array.isArray(value)) return invalid();
  const p = Object.fromEntries(Object.entries(value));
  if (typeof p.sessionId !== "string" || !p.sessionId || p.sessionId.length > limits.identityChars || /[\p{Cc}]/u.test(p.sessionId)) return invalid();
  if (typeof p.target !== "string" || !p.target || p.target.length > limits.identityChars || /[\p{Cc}]/u.test(p.target)) return invalid();
  const fields: Record<string, string[]> = {
    filesList: ["path"], filesDownload: ["path", "inlineImage"], filesUpload: ["path", "overwrite", "attachment"], filesRead: ["path", "format"], filesWrite: ["path", "content", "format", "expectedLastModified"],
    filesCreate: ["path", "type", "content", "format"], filesRename: ["path", "newPath"], filesCopy: ["path", "toDir"], filesDelete: ["path"],
  };
  const allowed = fields[method];
  if (!allowed || Object.keys(p).some((key) => key !== "sessionId" && key !== "target" && !allowed.includes(key))) return invalid();
  if (p.inlineImage !== undefined && p.inlineImage !== true) return invalid();
  const attachment = method === "filesUpload" && p.attachment !== undefined;
  // An attachment upload names only the file; the Gateway picks its place in the target's upload library.
  if (attachment && (p.path !== undefined || p.overwrite !== undefined || !attachmentName(p.attachment, limits))) return invalid();
  for (const field of attachment ? [] : ["path", ...(method === "filesRename" ? ["newPath"] : method === "filesCopy" ? ["toDir"] : [])]) {
    if (method === "filesList" && p[field] === undefined) continue;
    if (typeof p[field] !== "string" || p[field].length > limits.cwdChars) return invalid();
    if (p.inlineImage === true && !p[field].startsWith("/")) {
      if (!p[field] || /[\\\p{Cc}]/u.test(p[field]) || (p[field].startsWith("~") && !p[field].startsWith("~/"))) return invalid();
    } else if (method === "filesList" && (p[field] === "~" || p[field].startsWith("~/"))) {
      // The home directory is absolute and normalized, so the expanded path is valid exactly when this one is.
      absolutePath(`/${p[field].slice(2)}`);
    } else absolutePath(p[field]);
  }
  if (method === "filesUpload" && !attachment && typeof p.overwrite !== "boolean") return invalid();
  if (p.format !== undefined && p.format !== "text" && (method !== "filesRead" || p.format !== "base64")) return invalid();
  if (method === "filesWrite" && (typeof p.content !== "string" || p.format === undefined)) return invalid();
  if (method === "filesCreate" && (p.type !== "file" && p.type !== "directory" || p.type === "directory" && (p.content !== undefined || p.format !== undefined))) return invalid();
  if (p.content !== undefined && typeof p.content !== "string") return invalid();
  if (p.expectedLastModified !== undefined && (typeof p.expectedLastModified !== "string" || !/^mtime:-?\d+(?:\.\d+)?$/u.test(p.expectedLastModified) || !Number.isFinite(Number(p.expectedLastModified.slice(6))))) return invalid();
  return p;
}

function attachmentName(value: unknown, limits: LimitsOptions): boolean {
  return typeof value === "string" && value.length > 0 && value.length <= limits.attachmentNameChars && value !== "." && value !== ".."
    && !/[/\\\p{Cc}]/u.test(value);
}
