import { WireError } from "../../gateway/wire/create-error.ts";
import type { FileOperation } from "./files-types.ts";
import { request } from "./request.ts";

// Fixed scripts, paths only in argv. No file contents or unbounded diagnostics cross the connection.
// Upload references are hard links (see docs/wire/workspace.md#上传库): the link count of an uploaded file is the
// number of sessions that reference it, so `release` deletes a file once only its `files/` entry is left.
const SCRIPTS = {
  cp: 'exec cp -R -P -- "$1" "$2"',
  rmdir: 'exec rmdir -- "$1"',
  link: 'mkdir -p -- "$(dirname -- "$2")" && exec ln -- "$1" "$2"',
  "link-all": '[ -d "$1" ] || exit 0; mkdir -p -- "$2" || exit 1; for f in "$1"/*; do [ -e "$f" ] || continue; ln -- "$f" "$2/" || exit 1; done',
  release: 'd="$1/sessions/$2"; [ -d "$d" ] || exit 0; for f in "$d"/*; do [ -e "$f" ] || continue; id=${f##*/}; rm -f -- "$f" || exit 1;'
    + ' if [ -n "$(find "$1/files/$id" -type f -links 1)" ]; then rm -rf -- "$1/files/$id" || exit 1; fi; done; exec rmdir -- "$d"',
} as const;

export async function runCommand(op: FileOperation, command: keyof typeof SCRIPTS, paths: readonly string[]): Promise<void> {
  const { json } = await request(op, "exec", {
    argv: ["/bin/sh", "-c", `{ ${SCRIPTS[command]}; } >/dev/null 2>&1`, `prk-${command}`, ...paths], cwd: "/", env: {}, inheritEnv: true,
    timeoutMs: op.options.targetConnection.requestTimeoutMs,
  });
  if (json.exitCode !== 0) throw new WireError("HOST_ERROR", `${command} failed on the target (exit ${json.exitCode}); no automatic retry.`, { reason: "failed", exitCode: json.exitCode });
}
