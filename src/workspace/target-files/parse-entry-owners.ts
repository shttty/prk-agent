import type { WorkspaceFileMetadata } from "../files/files-types.ts";

export type EntryOwnership = Pick<WorkspaceFileMetadata, "permissions" | "owner" | "group" | "created">;

/** Parses `stat --printf '%n\0%A\0%U\0%G\0%W\0'` run on `./<name>` paths: NUL ends every field, so names may hold any byte but NUL. */
export function parseEntryOwners(output: string): Map<string, EntryOwnership> {
  const fields = output.split("\0");
  if (fields.pop() !== "" || fields.length % 5 !== 0) throw new Error("stat output is not whole NUL-terminated records");
  const owners = new Map<string, EntryOwnership>();
  for (let at = 0; at < fields.length; at += 5) {
    const [path = "", mode = "", owner = "", group = "", birth = ""] = fields.slice(at, at + 5);
    if (!path.startsWith("./") || !/^.[-rwxsStT]{9}$/.test(mode) || !/^(?:\d+|-)$/.test(birth)) throw new Error(`unexpected stat record for ${JSON.stringify(path)}`);
    // %W prints 0 (older coreutils) or - when the file system keeps no birth time.
    const created = Number(birth) * 1000;
    owners.set(path.slice(2), { permissions: mode.slice(1), owner, group, ...(created > 0 ? { created } : {}) });
  }
  return owners;
}
