import { resolveCacheRoot } from "../../target-environment/python/resolve-cache-root.ts";
import type { FileOperation } from "./files-types.ts";

/** The upload library on this operation's target: `files/<uploadId>/<name>` holds each file, `sessions/<sessionId>/<uploadId>` links to it. */
export function uploadsRoot(op: FileOperation): string {
  return resolveCacheRoot(op.home, op.options.uploadsRoot);
}
