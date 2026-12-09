import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { SHELL_INTEGRATION_ARTIFACT_NAME } from "../../../artifacts/internal/internal-artifact-constants.ts";
import { formatHashedVersion } from "../../../artifacts/internal/format-hashed-version.ts";

const root = fileURLToPath(new URL("../../../../vendor/ghostty-shell-integration/", import.meta.url));
const run = promisify(execFile);
let packing: Promise<{ bytes: Buffer; sha256: string; name: string; version: string }> | undefined;

export function packShellIntegration() {
  return packing ??= run("tar", ["--sort=name", "--mtime=@0", "--owner=0", "--group=0", "--numeric-owner", "--mode=u=rwX,go=rX", "-czf", "-", "-C", root,
    "zsh"], { encoding: "buffer" }).then(({ stdout: bytes }) => {
    const sha256 = createHash("sha256").update(bytes).digest("hex");
    return { bytes, sha256, name: SHELL_INTEGRATION_ARTIFACT_NAME, version: formatHashedVersion("zsh", sha256) };
  }).catch((error: unknown) => {
    packing = undefined;
    throw error;
  });
}
