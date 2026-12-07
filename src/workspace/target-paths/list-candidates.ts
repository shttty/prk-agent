import type { FileOperation, TargetFileContext } from "../target-files/files-types.ts";
import type { WorkspaceFileMetadata } from "../files/files-types.ts";
import type { NativeReferenceCandidate } from "../../sessions/native-interaction/native-types.ts";
import { list } from "../target-files/list.ts";
import { resolveReference } from "./resolve-reference.ts";

export async function listCandidates(op: FileOperation, target: TargetFileContext, token: string): Promise<{ candidates: NativeReferenceCandidate[]; truncated: boolean }> {
  const { directory, fragment } = resolveReference(target.cwd, op.home, token);
  const limits = op.options.references;
  const showHidden = fragment.startsWith(".");
  const toCandidate = (entry: WorkspaceFileMetadata): NativeReferenceCandidate => ({
    type: "target-file", source: "session-target", target: target.target, sessionId: target.sessionId,
    path: entry.path, name: entry.name, label: entry.type === "directory" ? "directory" : "file",
    selectable: (entry.type === "file" || entry.type === "notebook") && !entry.dangling,
    navigable: entry.type === "directory",
  });
  const listing = await list(op, directory, {
    includeOwners: false,
    filter: (name) => name.startsWith(".") === showHidden && name.toLocaleLowerCase().includes(fragment),
    maxEntries: limits.maxEntries,
    maxBytes: limits.listingBytes,
    envelopeBytes: Buffer.byteLength('{"candidates":[],"truncated":false}'),
    measure: (entry) => Buffer.byteLength(JSON.stringify(toCandidate(entry))),
  });
  return { candidates: listing.entries.map(toCandidate), truncated: listing.truncated };
}
