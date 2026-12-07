import { posix } from "node:path";
import { WireError } from "../../gateway/wire/create-error.ts";
import type { FileOperation } from "./files-types.ts";
import { request } from "./request.ts";
import { absolutePath } from "../target-paths/absolute-path.ts";

export async function deleteFile(op: FileOperation, path: string, cwd: string): Promise<{ path: string }> {
  absolutePath(path);
  const home = normalizeProtected(op.home);
  const normalizedCwd = normalizeProtected(cwd);
  rejectProtected(path, home, normalizedCwd);
  const { json } = await request(op, "lstat", { path });
  if (json.kind === "directory") {
    const canonicalPath = (await request(op, "realpath", { path })).json.path;
    if (typeof canonicalPath !== "string") throw new WireError("HOST_ERROR", "Malformed canonical target path.");
    const canonicalCwd = normalizedCwd ? await realpathOrNull(op, normalizedCwd) : null;
    const canonicalHome = home ? await realpathOrNull(op, home) : null;
    rejectProtected(normalizeProtected(canonicalPath) ?? canonicalPath, canonicalHome, canonicalCwd);
    await request(op, "rm", { path, recursive: true, force: false });
  } else {
    await request(op, "rm", { path, recursive: false, force: false });
  }
  return { path };
}

function normalizeProtected(value: string): string | null {
  if (!value || !value.startsWith("/")) return null;
  const normalized = posix.normalize(value);
  return normalized !== "/" && normalized.endsWith("/") ? normalized.slice(0, -1) : normalized;
}

function covers(candidate: string, protectedPath: string): boolean {
  return protectedPath === candidate || protectedPath.startsWith(candidate === "/" ? "/" : `${candidate}/`);
}

function rejectProtected(candidate: string, home: string | null, cwd: string | null): void {
  if (candidate === "/") throw new WireError("INVALID_REQUEST", "The target root cannot be deleted.");
  if (home && covers(candidate, home)) throw new WireError("INVALID_REQUEST", "The target home directory and its ancestors cannot be deleted.");
  if (cwd && covers(candidate, cwd)) throw new WireError("INVALID_REQUEST", "The session working directory and its ancestors cannot be deleted.");
}

async function realpathOrNull(op: FileOperation, path: string): Promise<string | null> {
  try {
    const resolved = (await request(op, "realpath", { path })).json.path;
    if (typeof resolved !== "string") throw new WireError("HOST_ERROR", "Malformed canonical target path.");
    return normalizeProtected(resolved);
  } catch (error) {
    if (error instanceof WireError && error.code === "NOT_FOUND") return null;
    throw error;
  }
}
