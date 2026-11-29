import type { FileOperation } from "./files-types.ts";
import { runCommand } from "./run-command.ts";
import { uploadsRoot } from "./uploads-root.ts";

export async function releaseUploads(op: FileOperation, sessionId: string): Promise<void> {
  await runCommand(op, "release", [uploadsRoot(op), sessionId]);
  console.error(`[${new Date().toISOString()}] Upload links of session ${sessionId} released on its target.`);
}
