import { WireError } from "../../gateway/wire/create-error.ts";
import type { ArtifactTarget, DeploymentContext } from "./deployment-types.ts";
import { readArtifact } from "./read-artifact.ts";

export async function install(ctx: DeploymentContext, target: ArtifactTarget): Promise<string> {
  const asset = await readArtifact(ctx, target);
  if (!asset.cached) throw new WireError("ENVIRONMENT_REQUIRED", `Deploy the instance environment before using ${asset.name}.`, { artifact: asset.name });
  return asset.path;
}
