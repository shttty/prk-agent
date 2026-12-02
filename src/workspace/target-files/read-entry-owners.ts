import type { FileOperation } from "./files-types.ts";
import { request } from "./request.ts";
import { parseEntryOwners } from "./parse-entry-owners.ts";
import type { EntryOwnership } from "./parse-entry-owners.ts";

// One GNU `stat` for the whole directory: pi-env reports no mode, owner or birth time. `-L` matches the listing, which
// shows a symlink as what it points to.
const SCRIPT = "exec find . -mindepth 1 -maxdepth 1 -exec stat -L --printf '%n\\0%A\\0%U\\0%G\\0%W\\0' -- {} + 2>/dev/null";

/** Permissions, owner, group and birth time of every entry of `path`, by name. Targets without GNU `stat` (BusyBox,
 * macOS) get an empty map and a logged warning: the listing never fails for this. */
export async function readEntryOwners(op: FileOperation, path: string): Promise<Map<string, EntryOwnership>> {
  const limit = op.options.workspace.directoryBytes;
  const chunks: Buffer[] = [];
  let bytes = 0;
  try {
    const { json } = await request(op, "exec", {
      argv: ["/bin/sh", "-c", SCRIPT, "prk-list-owners"], cwd: path, env: {}, inheritEnv: true,
      timeoutMs: op.options.targetConnection.requestTimeoutMs,
    }, {
      onEvent(event, payload) {
        if (event.kind !== "output" || event.stream !== "stdout") return;
        bytes += payload.byteLength;
        if (bytes <= limit) chunks.push(Buffer.from(payload));
      },
    });
    if (json.exitCode !== 0) throw new Error(`exit ${json.exitCode}`);
    if (bytes > limit) throw new Error(`output exceeds ${limit} bytes`);
    return parseEntryOwners(Buffer.concat(chunks).toString("utf8"));
  } catch (error) {
    console.warn(`[${new Date().toISOString()}] Permissions and owners of ${path} are not listed: ${error instanceof Error ? error.message : String(error)}`);
    return new Map();
  }
}
