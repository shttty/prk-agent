import type { ArtifactManifest, ArtifactPlatform, ArtifactReference } from "../../../artifacts/store/store-types.ts";
import { isArtifactReference } from "../../../artifacts/store/is-artifact-reference.ts";

export function available(manifest: ArtifactManifest, platform: ArtifactPlatform, ref: unknown, expectedName: string): ref is ArtifactReference {
  if (!isArtifactReference(ref) || ref.name !== expectedName) return false;
  return manifest.tools[ref.name]?.versions[ref.version]?.platforms[platform]?.sha256 === ref.sha256;
}
