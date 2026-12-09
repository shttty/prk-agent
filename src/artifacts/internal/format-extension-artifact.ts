import { createHash } from "node:crypto";
import { EXTENSION_ARTIFACT_PREFIX } from "./internal-artifact-constants.ts";
import { isArtifactIdentifier } from "../store/is-artifact-identifier.ts";

/** Map an npm package name (@scope/pkg or pkg) to a valid, readable artifact name. */
export function formatExtensionArtifactName(packageName: string): string {
  const normalized = (packageName.startsWith("@") ? packageName.slice(1).replace("/", "--") : packageName)
    .replace(/[^A-Za-z0-9._+-]+/gu, "-");
  const candidate = `${EXTENSION_ARTIFACT_PREFIX}${normalized}`;
  const name = candidate.length <= 128
    ? candidate
    : `${candidate.slice(0, 119)}-${createHash("sha256").update(packageName).digest("hex").slice(0, 8)}`;
  if (!isArtifactIdentifier(name)) throw new Error(`Cannot derive artifact name for package ${packageName}.`);
  return name;
}
