import { posix } from "node:path";
import type { FileOperation } from "./files-types.ts";
import { runCommand } from "./run-command.ts";
import { uploadsRoot } from "./uploads-root.ts";

export async function copyUploads(op: FileOperation, fromSessionId: string, toSessionId: string): Promise<void> {
  const sessions = posix.join(uploadsRoot(op), "sessions");
  await runCommand(op, "link-all", [posix.join(sessions, fromSessionId), posix.join(sessions, toSessionId)]);
}
