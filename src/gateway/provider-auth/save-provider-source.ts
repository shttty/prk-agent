import type { ManualProvider } from "../models/models-document-types.ts";
import type { HostContext } from "../host/host-state.ts";
import type { ProviderSourceInput, ProviderSourceResult } from "./auth-types.ts";
import { WireError } from "../wire/create-error.ts";
import { customProvider } from "../models/custom-provider.ts";
import { readModelsDocument } from "../models/read-models-document.ts";
import { saveModelsDocument } from "../models/save-models-document.ts";
import { LOGOUT_TIMEOUT_MS } from "./auth-constants.ts";

export async function providerSourceSave(ctx: HostContext, input: ProviderSourceInput): Promise<ProviderSourceResult> {
  const runtime = await ctx.methods.sharedModelRuntime();
  const { providerId, create, api, baseUrl, name, proxy } = input;
  const credentials = create ? await runtime.listCredentials({ signal: AbortSignal.timeout(LOGOUT_TIMEOUT_MS) }) : [];
  const document = readModelsDocument(ctx.host.paths.agentDir);
  if (create && (providerId in document.providers || runtime.getProvider(providerId) || ctx.models.modelProviders?.owners.has(providerId)
    || credentials.some((item) => item.providerId === providerId))) throw new WireError("CONFLICT", "PROVIDER_ID_TAKEN", { providerId });
  const provider: ManualProvider | undefined = create ? { models: [] } : customProvider(ctx, document, providerId);
  if (!provider) throw new WireError("CONFLICT", "PROVIDER_NOT_CUSTOM");
  if (runtime.getError()) throw new WireError("INVALID_REQUEST", "MODELS_DOCUMENT_INVALID");
  document.providers[providerId] = provider;
  provider.name = name;
  if (baseUrl !== undefined) provider.baseUrl = baseUrl;
  if (api !== undefined) provider.api = api;
  if (proxy === null) delete provider.proxy;
  else if (proxy !== undefined) provider.proxy = proxy;
  return saveModelsDocument(ctx, providerId, document);
}
