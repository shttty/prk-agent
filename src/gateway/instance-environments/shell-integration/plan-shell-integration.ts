import { Readable } from "node:stream";
import type { ArtifactStore } from "../../../artifacts/store/assemble-store.ts";
import type { ArtifactPlatform } from "../../../artifacts/store/store-types.ts";
import { readManifest } from "../../../artifacts/store/read-artifact-manifest.ts";
import { ArtifactError } from "../../../artifacts/upload-error/create-artifact-error.ts";
import { WireError } from "../../wire/create-error.ts";
import { packShellIntegration } from "./pack-shell-integration.ts";

export async function planShellIntegration(store: ArtifactStore, platform: ArtifactPlatform, allowBuild: boolean): Promise<string> {
  const { name, sha256, bytes } = await packShellIntegration();
  const published = () => readManifest(store.directory).tools[name]?.versions[sha256]?.platforms[platform]?.sha256 === sha256;
  if (!published()) {
    if (!allowBuild) throw new WireError("ENVIRONMENT_REQUIRED", "The instance environment needs the shell integration bundle.");
    try { await store.upload(name, sha256, platform, Readable.from([bytes]), sha256); }
    catch (error) {
      if (!(error instanceof ArtifactError) || error.status !== 409 || !published()) throw error;
    }
  }
  return name;
}
