import {
  EXTENSION_ARTIFACT_PREFIX,
  NATIVE_HOST_ARTIFACT_NAME,
  NODE_ARTIFACT_NAME,
  SHELL_INTEGRATION_ARTIFACT_NAME,
} from "./internal-artifact-constants.ts";

export function isInternalArtifact(name: string): boolean {
  return name === NODE_ARTIFACT_NAME
    || name === NATIVE_HOST_ARTIFACT_NAME
    || name === SHELL_INTEGRATION_ARTIFACT_NAME
    || name.startsWith(EXTENSION_ARTIFACT_PREFIX);
}
