import { CredentialSynchronizationError } from "@earendil-works/pi-coding-agent";
import { projectProviderSource } from "./project-provider-source.ts";
import { readModelsDocument } from "../models/read-models-document.ts";
import type { HostContext } from "../host/host-state.ts";
import type { ProviderLogoutResult } from "./auth-types.ts";
import { LOGOUT_TIMEOUT_MS } from "./auth-constants.ts";
import { WireError } from "../wire/create-error.ts";
import { publishCollectionEvent } from "../collection-events/publish-collection-event.ts";

export async function providerAuthLogout(ctx: HostContext, providerId: string): Promise<ProviderLogoutResult> {
  const activeLoginId = ctx.providerAuth.activeByProvider.get(providerId);
  if (activeLoginId) {
    throw new WireError("CONFLICT", `Cancel the active login for ${providerId} before logging out.`, { activeLoginId });
  }
  const runtime = await ctx.methods.sharedModelRuntime();
  const custom = projectProviderSource(ctx, readModelsDocument(ctx.host.paths.agentDir), providerId);
  if (custom?.keyProtected) throw new WireError("CONFLICT", "PROVIDER_KEY_PROTECTED");
  const stored = await runtime.listCredentials({ signal: AbortSignal.timeout(LOGOUT_TIMEOUT_MS) });
  const hasStored = stored.some((item) => item.providerId === providerId);
  if (!hasStored) {
    if (!runtime.getProvider(providerId)) throw new WireError("NOT_FOUND", `Unknown provider: ${providerId}`);
    return { providerId, removed: false };
  }
  try {
    await runtime.logout(providerId, { signal: AbortSignal.timeout(LOGOUT_TIMEOUT_MS) });
    publishCollectionEvent(ctx, { type: "model_catalog_changed", timestamp: new Date().toISOString(), details: {} });
    return { providerId, removed: true };
  } catch (error) {
    if (error instanceof CredentialSynchronizationError) {
      publishCollectionEvent(ctx, { type: "model_catalog_changed", timestamp: new Date().toISOString(), details: {} });
      return { providerId, removed: true, warning: error.message };
    }
    throw error;
  }
}
