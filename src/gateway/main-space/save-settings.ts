import { unlink } from "node:fs/promises";
import type { HostContext } from "../host/host-state.ts";
import type { MainSpaceConfig, MainSpaceSettings } from "../../config/main/main-types.ts";
import { parseMainConfig } from "../../config/main/parse-main-config.ts";
import { readPrkConfigSnapshot } from "../../config/document/read-prk-config-snapshot.ts";
import { readPrkInstanceSnapshot } from "../../config/document/read-prk-instance-snapshot.ts";
import { parsePrkConfig } from "../../config/document/parse-prk-config.ts";
import { stageConfig } from "../instances/stage-config.ts";
import { publishConfig } from "../instances/publish-config.ts";
import { gatewayLoadablePackages } from "../remote-packages/list-loadable-packages.ts";
import { packageLoadId } from "../../plugins/package-load/package-load-id.ts";
import { providerUnloadError } from "../../plugins/package-load/provider-unload-error.ts";
import { WireError } from "../wire/create-error.ts";

export async function mainSpaceSet(ctx: HostContext, request: MainSpaceConfig): Promise<MainSpaceSettings> {
  let main: ReturnType<typeof parseMainConfig>;
  try { main = parseMainConfig(request, ctx.derivation.derivationConfig.delegationPolicies, ctx.host.config.limits); }
  catch (error) { throw new WireError("INVALID_REQUEST", error instanceof Error ? error.message : "Invalid Main space configuration."); }
  const provider = gatewayLoadablePackages(ctx).find((pkg) => pkg.providerIds.length && main.capabilities?.[packageLoadId(pkg.source)] === false);
  if (provider) throw providerUnloadError(provider);
  return ctx.methods.exclusive(async () => {
    const snapshot = await readPrkConfigSnapshot(ctx.host.paths.configPath);
    const instances = await readPrkInstanceSnapshot(ctx.instances.targetConfigPath);
    const document = snapshot.document ?? {};
    const persisted = {
      delegation: main.delegation,
      defaultSubscribe: main.defaultSubscribe,
      ...(main.model === undefined ? {} : { model: main.model }),
      ...(main.thinkingLevel === undefined ? {} : { thinkingLevel: main.thinkingLevel }),
      ...(main.defaultCwd === undefined ? {} : { defaultCwd: main.defaultCwd }),
      ...(main.capabilities && Object.keys(main.capabilities).length > 0 ? { capabilities: { ...main.capabilities } } : {}),
      ...(main.instructions === undefined ? {} : { instructions: main.instructions }),
    };
    document.main = persisted;
    try { parsePrkConfig(document, instances.document ?? { instances: [] }); }
    catch (error) { throw new WireError("INVALID_REQUEST", error instanceof Error ? error.message : "Invalid PRK configuration."); }
    const staged = await stageConfig(ctx.host.paths.configPath, document);
    try {
      if (ctx.lifecycle.closing) throw new WireError("BUSY", "Gateway is shutting down; Main space settings were not changed.");
      publishConfig(ctx.host.paths.configPath, staged, snapshot.hash);
      ctx.host.config = { ...ctx.host.config, main };
      for (const entry of ctx.host.collection.snapshot()) {
        if (entry.state === "closed" || entry.state === "closing" || !ctx.methods.isMainSession(entry.sessionId)) continue;
        ctx.host.collection.get(entry.sessionId)?.refreshToolDeclarations();
      }
      return ctx.methods.mainSpaceGet();
    } finally {
      await unlink(staged.temporary).catch(() => {});
    }
  });
}
