import { randomUUID } from "node:crypto";
import { posix } from "node:path";
import type { FilesState, FileUpload, TargetFileContext } from "./files-types.ts";
import { withOperation } from "./with-operation.ts";
import { request } from "./request.ts";
import { runCommand } from "./run-command.ts";
import { streamUpload } from "./stream-upload.ts";
import { uploadsRoot } from "./uploads-root.ts";

/** Streams a composer file into the target's upload library and links it to the session; returns its library path. */
export async function* uploadAttachment(state: FilesState, context: TargetFileContext, name: string, wireChunkBytes: number): FileUpload {
  const uploadId = randomUUID();
  const root = await withOperation(state, context, async (op) => {
    const root = uploadsRoot(op);
    await request(op, "mkdir", { path: posix.join(root, "files", uploadId), recursive: true });
    return root;
  });
  const directory = posix.join(root, "files", uploadId);
  const path = posix.join(directory, name);
  try {
    yield* streamUpload(state, context, path, false, wireChunkBytes);
    await withOperation(state, context, (op) => runCommand(op, "link", [path, posix.join(root, "sessions", context.sessionId, uploadId)]));
  } catch (error) {
    try { await withOperation(state, context, (op) => request(op, "rm", { path: directory, recursive: true, force: true })); }
    catch (cleanup) { console.warn(`[${new Date().toISOString()}] Attachment upload cleanup could not be confirmed: ${directory}`, cleanup); }
    throw error;
  }
  console.error(`[${new Date().toISOString()}] Attachment ${path} uploaded for session ${context.sessionId}.`);
  return { path };
}
