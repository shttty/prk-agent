import { RemoteExecutionEnv } from "@earendil-works/pi-env";
import type { TargetEnvironmentLease } from "../../target-environment/connection/connection-types.ts";
import type { DeploymentContext, DeploymentArtifact } from "./deployment-types.ts";
import { writeTransferredArtifact } from "./write-transferred-artifact.ts";

export async function transferArtifact(ctx: DeploymentContext, asset: DeploymentArtifact, transfer: { path: string; size: number; gzip: boolean }, environment: TargetEnvironmentLease, acknowledged: (bytes: number) => void): Promise<boolean> {
  const { name, kind, sha256, size } = asset;
  const begin = await ctx.lease.request("remoteExtensions", "assetBegin", { sha256, size, kind,
    ...(kind === "tool" ? { name } : {}) }, undefined, ctx.onProgress);
  if (typeof begin.cached !== "boolean" || begin.path !== asset.path) throw new Error(`Target artifact changed: ${name}.`);
  ctx.onProgress?.({ sha256, stage: "prepared", completed: 1 });
  if (begin.cached) return false;
  if (typeof begin.uploadPath !== "string" || typeof begin.blob !== "string") throw new Error(`Invalid artifact staging path: ${name}.`);
  const remote = new RemoteExecutionEnv({ connection: environment.connection, id: environment.generation, cwd: "/" });
  let finishing = false;
  try {
    await writeTransferredArtifact({ remote, signal: environment.signal, binChunkBytes: ctx.binChunkBytes }, {
      name, sha256, executable: kind !== "tar",
    }, transfer, { uploadPath: begin.uploadPath, blob: begin.blob }, acknowledged);
    ctx.onProgress?.({ sha256, stage: "installed", completed: transfer.size });
    const finish = await ctx.lease.request("remoteExtensions", "assetFinish", { sha256 }, undefined, progress => {
      // Once the target enters finish_upload, its finally owns cleanup even if our wait expires.
      finishing = true;
      ctx.onProgress?.(progress);
    });
    if (finish.path !== asset.path) throw new Error(`Target artifact path changed: ${name}.`);
    ctx.onProgress?.({ sha256, stage: "finished", completed: 1 });
    return true;
  } catch (error) {
    if (finishing) throw error;
    try { await ctx.lease.request("remoteExtensions", "assetAbort", { sha256 }); } catch { /* Lost channel shutdown owns its staged uploads. */ }
    throw error;
  }
}
