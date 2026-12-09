import { Value } from "typebox/value";
import { packageSchema } from "./package-protocol.ts";
import type { RemoteExtensionPackage } from "./package-types.ts";
import { isArtifactDigest } from "../../artifacts/store/is-artifact-digest.ts";
import { isArtifactReference } from "../../artifacts/store/is-artifact-reference.ts";
import { NODE_ARTIFACT_NAME } from "../../artifacts/internal/internal-artifact-constants.ts";
import { formatExtensionArtifactName } from "../../artifacts/internal/format-extension-artifact.ts";

export function parseRemoteExtensionPackage(value: unknown, path = "remote extension"): RemoteExtensionPackage {
  if (!Value.Check(packageSchema, value)) throw new Error(`Invalid ${path}: expected name, version, bundle, node, sha256, platform and extensions.`);
  const pkg = value as RemoteExtensionPackage;
  if ([pkg.name, pkg.version, ...pkg.extensions].some((text) => /\p{Cc}/u.test(text))) {
    throw new Error(`Invalid ${path}: package names, versions and extension paths must not contain control characters.`);
  }
  if (pkg.extensions.some((entry) => entry.startsWith("/") || entry.split(/[\\/]/u).some((part) => part === ".." || part === ""))) {
    throw new Error(`Invalid ${path}: extension entry paths must remain relative to the bundle.`);
  }
  if (!isArtifactDigest(pkg.sha256)
    || !isArtifactReference(pkg.bundle) || pkg.bundle.name !== formatExtensionArtifactName(pkg.name) || pkg.bundle.sha256 !== pkg.sha256
    || !isArtifactReference(pkg.node) || pkg.node.name !== NODE_ARTIFACT_NAME) {
    throw new Error(`Invalid ${path}: bundle and Node references must use valid versioned artifact references matching their SHA-256.`);
  }
  return structuredClone(pkg);
}
