import { builtinProviders } from "@earendil-works/pi-ai/providers/all";
import type { HostContext } from "../host/host-state.ts";
import type { ManualProvider, ModelsDocument } from "./models-document-types.ts";

const builtins = new Set<string>(builtinProviders().map(({ id }) => id));

export function customProvider(ctx: HostContext, document: ModelsDocument, providerId: string): ManualProvider | undefined {
  if (!Object.hasOwn(document.providers, providerId) || builtins.has(providerId) || ctx.models.modelProviders?.owners.has(providerId)) return;
  const config = document.providers[providerId];
  if (config && config.oauth === undefined) return config;
}
