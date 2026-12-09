import { isArtifactDigest } from "../store/is-artifact-digest.ts";
import { isArtifactIdentifier } from "../store/is-artifact-identifier.ts";

/** Build a readable immutable artifact version `<prefix>-<sha256[0..8]>`. */
export function formatHashedVersion(prefix: string, sha256: string): string {
  if (!isArtifactDigest(sha256)) throw new Error("Artifact digest must be a 64-character lowercase hex SHA-256.");
  const short = sha256.slice(0, 8);
  const clean = prefix.replace(/[^A-Za-z0-9._+-]+/gu, "-");
  const bounded = clean.length > 119 ? clean.slice(0, 119) : clean;
  const version = `${bounded}-${short}`;
  if (!isArtifactIdentifier(version)) throw new Error(`Cannot derive artifact version from ${prefix}.`);
  return version;
}
