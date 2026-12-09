import { Readable } from "node:stream";
import type { ArtifactStore } from "../../../artifacts/store/assemble-store.ts";
import type { ArtifactPlatform, ArtifactReference } from "../../../artifacts/store/store-types.ts";
import { readManifest } from "../../../artifacts/store/read-artifact-manifest.ts";
import { ArtifactError } from "../../../artifacts/upload-error/create-artifact-error.ts";
import { WireError } from "../../wire/create-error.ts";
import { packShellIntegration } from "./pack-shell-integration.ts";

export async function planShellIntegration(store: ArtifactStore, platform: ArtifactPlatform, allowBuild: boolean): Promise<ArtifactReference> {
  const { name, version, sha256, bytes } = await packShellIntegration();
  const existing = () => readManifest(store.directory).tools[name]?.versions[version]?.platforms[platform];
  const current = existing();
  if (current && current.sha256 !== sha256) {
    throw new Error(`Artifact ${name}@${version} (${platform}) already exists with a different SHA-256.`);
  }
  if (!current) {
    if (!allowBuild) throw new WireError("ENVIRONMENT_REQUIRED", "The instance environment needs the shell integration bundle.");
    try { await store.upload(name, version, platform, Readable.from([bytes]), sha256); }
    catch (error) {
      if (!(error instanceof ArtifactError) || error.status !== 409 || existing()?.sha256 !== sha256) throw error;
    }
  }
  if (allowBuild && readManifest(store.directory).tools[name]?.current !== version) {
    await store.setCurrent(name, version);
  }
  return { name, version, sha256 };
}
