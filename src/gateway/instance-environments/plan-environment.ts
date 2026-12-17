import type { HostContext } from "../host/host-state.ts";
import type { AssetProgress, TargetLease } from "../../target-channel/lease/lease-types.ts";
import type { ArtifactTarget, DeploymentArtifact, DeploymentContext } from "../../remote-extensions/deployment/deployment-types.ts";
import { buildNativeToolHost } from "../../remote-extensions/bundle/build-native-tool-host.ts";
import { readArtifact } from "../../remote-extensions/deployment/read-artifact.ts";
import { planHostPackage } from "./plan-host-package.ts";
import { planShellIntegration } from "./shell-integration/plan-shell-integration.ts";
import { listBinaries } from "../../codemode/binary-delivery/list-binaries.ts";
import { discoverKernelToolCatalog } from "../../codemode/module-catalog/discover-kernel-tool-catalog.ts";
import { WireError } from "../wire/create-error.ts";

export async function planEnvironment(ctx: HostContext, targetName: string, lease: TargetLease, allowBuild = false, onProgress?: (progress: AssetProgress) => void): Promise<{ context: DeploymentContext; artifacts: DeploymentArtifact[] }> {
  const target = ctx.instances.targets.find(({ id }) => id === targetName);
  if (!target) throw new WireError("NOT_FOUND", "Execution target is not configured.");
  const platform = await lease.request("remoteExtensions", "platform");
  const architecture = platform.machine === "x86_64" || platform.machine === "amd64" ? "x86_64" : platform.machine === "aarch64" || platform.machine === "arm64" ? "aarch64" : undefined;
  if (platform.system !== "Linux" || !architecture) throw new Error(`Unsupported environment platform: ${platform.system}/${platform.machine}`);
  const context: DeploymentContext = { lease, onProgress, storeDir: ctx.host.artifactStore.directory, target: { system: "Linux", machine: architecture }, binChunkBytes: ctx.host.config.codemode.binChunkBytes };
  const native = await buildNativeToolHost({ store: ctx.host.artifactStore, platform: architecture, cacheOnly: !allowBuild });
  const required = new Map<string, ArtifactTarget>();
  const add = (item: ArtifactTarget) => {
    const key = item.kind === "tool" ? `tool:${item.name}` : `${item.kind}:${item.artifact.sha256}`;
    if (!required.has(key)) required.set(key, item);
  };
  add(ctx.host.config.remoteHost.runtime === "bun"
    ? { kind: "tool", name: "bun" }
    : { kind: "binary", artifact: native.node });
  add({ kind: "tar", artifact: native.bundle });
  add({ kind: "tar", artifact: await planShellIntegration(ctx.host.artifactStore, architecture, allowBuild) });
  for (const pkg of ctx.methods.remoteConfiguration(targetName).packages) {
    if (!pkg.enabled || pkg.location !== "host" || target.local) continue;
    const bundle = await planHostPackage(ctx, targetName, pkg, allowBuild);
    if (bundle) add({ kind: "tar", artifact: bundle });
  }
  add({ kind: "tool", name: "rg" });
  add({ kind: "tool", name: "fd" });
  for (const name of listBinaries(context.storeDir)) add({ kind: "tool", name });
  for (const entry of await discoverKernelToolCatalog(ctx.host.paths.home, targetName)) {
    for (const name of entry.dependencies?.binaries ?? []) add({ kind: "tool", name });
  }
  const artifacts = [];
  for (const item of required.values()) artifacts.push(await readArtifact(context, item));
  return { context, artifacts };
}
