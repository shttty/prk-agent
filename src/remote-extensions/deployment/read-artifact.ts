import { stat } from "node:fs/promises";
import { join } from "node:path";
import { readManifest } from "../../artifacts/store/read-artifact-manifest.ts";
import { isArtifactReference } from "../../artifacts/store/is-artifact-reference.ts";
import { answerBinRequest } from "../../codemode/binary-delivery/answer-bin-request.ts";
import { ARCH } from "../../codemode/binary-delivery/binary-platforms.ts";
import type { ArtifactTarget, DeploymentArtifact, DeploymentContext } from "./deployment-types.ts";

async function readPinnedMetadata(ctx: DeploymentContext, target: Extract<ArtifactTarget, { kind: "binary" | "tar" }>): Promise<{ sha256: string; size: number }> {
  const { artifact } = target;
  if (!isArtifactReference(artifact)) throw new Error(`Invalid artifact reference for ${target.kind}.`);
  if (ctx.target.system !== "Linux") throw new Error(`Artifacts support Linux targets only; this target reports ${JSON.stringify(ctx.target.system)}.`);
  const arch = ARCH[ctx.target.machine.toLowerCase()];
  if (!arch) throw new Error(`Artifacts support x86_64 and aarch64 only; this target reports ${JSON.stringify(ctx.target.machine)}.`);
  const tools = readManifest(ctx.storeDir).tools;
  const tool = Object.hasOwn(tools, artifact.name) ? tools[artifact.name] : undefined;
  const version = tool && Object.hasOwn(tool.versions, artifact.version) ? tool.versions[artifact.version] : undefined;
  const asset = version?.platforms[arch];
  if (!asset) throw new Error(`No ${artifact.name}@${artifact.version} artifact for linux-${arch} on the Gateway.`);
  if (asset.sha256 !== artifact.sha256) throw new Error(`Artifact ${artifact.name}@${artifact.version} does not match expected SHA-256.`);
  const path = join(ctx.storeDir, "store", asset.sha256);
  try {
    return { sha256: asset.sha256, size: (await stat(path)).size };
  } catch (error) {
    throw new Error(`Cannot read Gateway artifact ${path}: ${error instanceof Error ? error.message : String(error)}`);
  }
}

export async function readArtifact(ctx: DeploymentContext, target: ArtifactTarget): Promise<DeploymentArtifact> {
  const name = target.kind === "tool" ? target.name : target.artifact.name;
  const version = target.kind === "tool" ? undefined : target.artifact.version;
  const metadata = target.kind === "tool"
    ? await answerBinRequest(ctx.storeDir, { name: target.name, ...ctx.target })
    : await readPinnedMetadata(ctx, target);
  if (!("sha256" in metadata) || !Number.isSafeInteger(metadata.size) || metadata.size < 0) throw new Error(`Invalid artifact metadata for ${name}.`);
  const result = await ctx.lease.request("remoteExtensions", "assetCheck", { ...metadata, kind: target.kind,
    ...(target.kind === "tool" ? { name } : {}) }, undefined, ctx.onProgress);
  if (typeof result.cached !== "boolean" || typeof result.path !== "string" || !result.path.startsWith("/")) throw new Error(`Invalid target artifact result for ${name}.`);
  ctx.onProgress?.({ sha256: metadata.sha256, stage: "checked", completed: 1 });
  return { name, ...(version === undefined ? {} : { version }), kind: target.kind, ...metadata, cached: result.cached, path: result.path };
}
