import { randomUUID } from "node:crypto";
import { chmod, mkdir, unlink, writeFile } from "node:fs/promises";
import { basename, dirname } from "node:path";
import { formatTomlDocument } from "../../config/document/storage/format-toml-document.ts";
import { WireError } from "../wire/create-error.ts";

export interface StagedConfig {
  readonly temporary: string;
  readonly text: string;
}

export async function stageConfig(path: string, document: object, mode?: number): Promise<StagedConfig> {
  let text: string;
  try {
    const kind = basename(path) === "instances.toml" ? "instances.toml" : "config.toml";
    text = formatTomlDocument(kind, document);
  } catch (error) {
    throw new WireError("INVALID_REQUEST", `Configuration not saved: ${error instanceof Error ? error.message : String(error)}`);
  }
  const effectiveMode = mode ?? (containsHttpAuthToken(document) ? 0o600 : undefined);
  const temporary = `${path}.${process.pid}.${randomUUID()}.tmp`;
  try {
    await mkdir(dirname(path), { recursive: true, mode: 0o700 });
    await writeFile(temporary, text, { encoding: "utf8", flag: "wx", ...(effectiveMode === undefined ? {} : { mode: effectiveMode }) });
    if (effectiveMode !== undefined) await chmod(temporary, effectiveMode);
    return { temporary, text };
  } catch {
    try { await unlink(temporary); } catch { /* best effort cleanup */ }
    throw new Error("Session configuration could not be staged; existing configuration retained.");
  }
}

function containsHttpAuthToken(document: object): boolean {
  const http = (document as Record<string, unknown>).http;
  if (!http || typeof http !== "object" || Array.isArray(http)) return false;
  const auth = (http as Record<string, unknown>).auth;
  if (!auth || typeof auth !== "object" || Array.isArray(auth)) return false;
  return typeof (auth as Record<string, unknown>).token === "string" && (auth as Record<string, unknown>).token !== "";
}
