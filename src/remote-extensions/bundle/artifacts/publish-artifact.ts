import { createReadStream } from "node:fs";
import { ArtifactError } from "../../../artifacts/upload-error/create-artifact-error.ts";
import { readManifest } from "../../../artifacts/store/read-artifact-manifest.ts";
import { isArtifactIdentifier } from "../../../artifacts/store/is-artifact-identifier.ts";
import type { ArtifactPlatform, ArtifactReference } from "../../../artifacts/store/store-types.ts";
import type { ArtifactStore } from "../../../artifacts/store/assemble-store.ts";
import { sha256 } from "./hash-artifact.ts";

export async function publish(
  store: ArtifactStore,
  name: string,
  version: string | ((digest: string) => string),
  platform: ArtifactPlatform,
  path: string,
): Promise<ArtifactReference> {
  const digest = await sha256(path);
  const resolvedVersion = typeof version === "function" ? version(digest) : version;
  if (!isArtifactIdentifier(name) || !isArtifactIdentifier(resolvedVersion)) {
    throw new Error(`Invalid artifact identifier: ${name}@${resolvedVersion}.`);
  }
  const existing = readManifest(store.directory).tools[name]?.versions[resolvedVersion]?.platforms[platform];
  if (!existing) {
    try { await store.upload(name, resolvedVersion, platform, createReadStream(path), digest); }
    catch (error) {
      // Concurrent identical builds may publish the same immutable artifact first.
      const entry = readManifest(store.directory).tools[name]?.versions[resolvedVersion]?.platforms[platform];
      if (!(error instanceof ArtifactError) || error.status !== 409 || entry?.sha256 !== digest) throw error;
    }
  } else if (existing.sha256 !== digest) {
    throw new Error(`Artifact ${name}@${resolvedVersion} (${platform}) already exists with a different SHA-256.`);
  }
  if (readManifest(store.directory).tools[name]?.current !== resolvedVersion) {
    await store.setCurrent(name, resolvedVersion);
  }
  return { name, version: resolvedVersion, sha256: digest };
}
