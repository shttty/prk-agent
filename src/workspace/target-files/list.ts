import { posix } from "node:path";
import { WireError } from "../../gateway/wire/create-error.ts";
import type { FileOperation, FileListing, ListOptions } from "./files-types.ts";
import { request } from "./request.ts";
import { formatMetadata } from "./format-metadata.ts";
import { stat } from "./stat.ts";
import { expandHomePath } from "../target-paths/expand-home-path.ts";
import { readEntryOwners } from "./read-entry-owners.ts";
import type { WorkspaceFileMetadata } from "../files/files-types.ts";

/** `requested` may start with `~` (the request boundary checked the rest); the listing reports the expanded path. */
export async function list(op: FileOperation, requested: string, options: ListOptions = {}): Promise<FileListing> {
  const path = expandHomePath(requested, op.home);
  const opened = await request(op, "opendir", { path });
  const handle = opened.json.handle;
  const includeOwners = options.includeOwners ?? true;
  // Runs alongside the first directory page; never rejects.
  const pending = includeOwners ? readEntryOwners(op, path) : undefined;
  const entries: FileListing["entries"] = [];
  const limits = op.options.workspace;
  const maxEntries = options.maxEntries ?? limits.directoryEntries;
  const maxBytes = options.maxBytes ?? limits.directoryBytes;
  const filter = options.filter;
  const measure = options.measure ?? ((entry: WorkspaceFileMetadata) => Buffer.byteLength(JSON.stringify(entry)));
  let bytes = options.envelopeBytes ?? Buffer.byteLength(JSON.stringify({ path, entries: [], truncated: false }));
  let truncated = false;
  try {
    if (bytes > maxBytes) throw new WireError("TOO_LARGE", "Directory budget cannot hold its response envelope.");
    scan: while (true) {
      const pageSize = filter ? limits.directoryPageEntries : Math.min(limits.directoryPageEntries, maxEntries - entries.length + 1);
      const { json } = await request(op, "readdir", { handle, max: pageSize }, { session: opened.session });
      if (!Array.isArray(json.entries) || typeof json.done !== "boolean") throw new WireError("HOST_ERROR", "Malformed target directory page.");
      const owners = pending ? await pending : undefined;
      for (const item of json.entries) {
        if (!item || typeof item !== "object" || typeof item.name !== "string") throw new WireError("HOST_ERROR", "Malformed target directory entry.");
        if (filter && !filter(item.name)) continue;
        if (item.error) {
          if (item.error.code === "ENOENT") continue;
          throw new WireError("HOST_ERROR", `Cannot stat target directory entry ${item.name}.`);
        }
        const entryPath = posix.join(path, item.name);
        let entry = formatMetadata(item.info, entryPath);
        if (entry.type === "other") continue;
        if (entry.type === "symlink") entry = await followLink(op, entry);
        if (owners) entry = { ...entry, ...owners.get(item.name) };
        const size = measure(entry) + (entries.length ? 1 : 0);
        if (entries.length >= maxEntries || bytes + size > maxBytes) { truncated = true; break scan; }
        entries.push(entry);
        bytes += size;
      }
      if (json.done) break;
    }
  } finally {
    await request(op, "close", { handle }, { signal: undefined, session: opened.session });
  }
  entries.sort((a, b) => (a.type === "directory" ? 0 : 1) - (b.type === "directory" ? 0 : 1) || a.name.localeCompare(b.name));
  return { path, entries, truncated };
}

/** A link whose target is gone stays listed as a file, so one stale link does not hide the whole directory. */
async function followLink(op: FileOperation, link: WorkspaceFileMetadata): Promise<WorkspaceFileMetadata> {
  try { return await stat(op, link.path); }
  catch (error) {
    if (!(error instanceof WireError) || error.code !== "NOT_FOUND") throw error;
    return { ...link, type: "file", dangling: true };
  }
}
