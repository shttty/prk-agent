import type { HostContext } from "../../host/host-state.ts";
import { WireError } from "../../wire/create-error.ts";
import { customProvider } from "../custom-provider.ts";
import { readModelsDocument } from "../read-models-document.ts";

export async function openModelSource(ctx: HostContext, providerId: string) {
  const runtime = await ctx.methods.sharedModelRuntime();
  if (runtime.getError()) throw new WireError("INVALID_REQUEST", "MODELS_DOCUMENT_INVALID");
  const document = readModelsDocument(ctx.host.paths.agentDir);
  const source = customProvider(ctx, document, providerId);
  if (!source?.api) throw new WireError("INVALID_REQUEST", "PROVIDER_NOT_CUSTOM");
  const api = source.api;
  const discoverable = !!source.baseUrl && (api === "openai-completions" || api === "openai-responses");
  return { runtime, document, source, api, discoverable };
}
