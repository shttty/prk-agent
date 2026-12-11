import { publishCollectionEvent } from "../collection-events/publish-collection-event.ts";
import { publishConfig } from "../instances/publish-config.ts";
import { unlink } from "node:fs/promises";
import type { HostContext } from "../host/host-state.ts";
import type { DerivationChange, DerivationSettings } from "../../config/derivation/derivation-types.ts";
import { parseDerivationChange } from "../../config/derivation/parse-change.ts";
import { readPrkConfigSnapshot } from "../../config/document/read-prk-config-snapshot.ts";
import { parsePrkConfig } from "../../config/document/parse-prk-config.ts";
import { stageConfig } from "../instances/stage-config.ts";
import { rejectProviderRoleUnload } from "./reject-provider-role-unload.ts";
import { gatewayLoadablePackages } from "../remote-packages/list-loadable-packages.ts";
import { WireError } from "../wire/create-error.ts";

export async function derivationSet(ctx: HostContext, request: DerivationChange): Promise<DerivationSettings> {
  let change: ReturnType<typeof parseDerivationChange>;
  try { change = parseDerivationChange(request); }
  catch (error) { throw new WireError("INVALID_REQUEST", error instanceof Error ? error.message : "Invalid derivation configuration."); }
  const { derivation, delegation } = change;
  rejectProviderRoleUnload(derivation, gatewayLoadablePackages(ctx));
  return ctx.methods.exclusive(async () => {
    const snapshot = await readPrkConfigSnapshot(ctx.host.paths.configPath);
    const document = snapshot.document ?? {};
    document.derivation = request.derivation;
    document.session = { ...document.session as Record<string, unknown> | undefined, delegation };
    try { parsePrkConfig(document); }
    catch (error) { throw new WireError("INVALID_REQUEST", error instanceof Error ? error.message : "Invalid PRK configuration."); }
    const staged = await stageConfig(ctx.host.paths.configPath, document);
    try {
      if (ctx.lifecycle.closing) throw new WireError("BUSY", "Gateway is shutting down; derivation settings were not changed.");
      publishConfig(ctx.host.paths.configPath, staged, snapshot.hash);
      ctx.derivation.derivationConfig = derivation;
      ctx.host.config = { ...ctx.host.config, derivation, session: { ...ctx.host.config.session, delegation } };
      for (const entry of ctx.host.collection.snapshot()) {
        if (entry.state === "closed" || entry.state === "closing") continue;
        ctx.host.collection.get(entry.sessionId)?.refreshToolDeclarations();
      }
      publishCollectionEvent(ctx, { type: "derivation_settings_changed", timestamp: new Date().toISOString(), details: { delegationPolicies: derivation.delegationPolicies } });
      return ctx.methods.derivationGet();
    } finally {
      await unlink(staged.temporary).catch(() => {});
    }
  });
}
