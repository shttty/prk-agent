import { join } from "node:path";
import type { ArtifactPlatform } from "../../../artifacts/store/store-types.ts";
import type { ArtifactStore } from "../../../artifacts/store/assemble-store.ts";
import { NODE_ARTIFACT_NAME } from "../../../artifacts/internal/internal-artifact-constants.ts";
import { formatHashedVersion } from "../../../artifacts/internal/format-hashed-version.ts";
import { run } from "../archive/run-archive-command.ts";
import { nodeRuntime } from "../runtime/resolve-node-runtime.ts";
import type { RemoteExtensionArtifacts } from "../bundle-types.ts";
import { publish } from "./publish-artifact.ts";

export async function publishBundle(
  store: ArtifactStore,
  platform: ArtifactPlatform,
  work: string,
  bundle: string,
  target: { name: string; version: string },
): Promise<RemoteExtensionArtifacts> {
  const archive = join(work, "bundle.tar.gz");
  await run("tar", ["--sort=name", "--mtime=@0", "--owner=0", "--group=0", "--numeric-owner", "-czf", archive, "-C", bundle, "."]);
  const node = await publish(store, NODE_ARTIFACT_NAME, process.versions.node, platform, await nodeRuntime(platform, work));
  const artifact = await publish(store, target.name, (digest) => formatHashedVersion(target.version, digest), platform, archive);
  return { node, bundle: artifact };
}
