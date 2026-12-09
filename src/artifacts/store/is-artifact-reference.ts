import type { ArtifactReference } from "./store-types.ts";
import { isArtifactDigest } from "./is-artifact-digest.ts";
import { isArtifactIdentifier } from "./is-artifact-identifier.ts";

export function isArtifactReference(value: unknown): value is ArtifactReference {
  if (typeof value !== "object" || value === null) return false;
  const { name, version, sha256 } = value as Record<string, unknown>;
  return typeof name === "string" && isArtifactIdentifier(name)
    && typeof version === "string" && isArtifactIdentifier(version)
    && typeof sha256 === "string" && isArtifactDigest(sha256);
}
