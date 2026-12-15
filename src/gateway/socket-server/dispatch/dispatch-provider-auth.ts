import type { PeerContext, Respond } from "../connection/peer-state.ts";
import type { Request } from "../../wire/wire-types.ts";
import type { ProviderAuthLoginRespondInput, ProviderAuthLoginStartInput, ProviderSourceInput } from "../../provider-auth/auth-types.ts";

export async function dispatchProviderAuth(ctx: PeerContext, respond: Respond, request: Request): Promise<void> {
  const { id, method, params } = request;
  const { host } = ctx.listener;
  if (method === "providerAuthList") { respond(id, await host.providerAuthList()); return; }
  if (method === "providerAuthLoginStart") { respond(id, await host.providerAuthLoginStart(params as unknown as ProviderAuthLoginStartInput)); return; }
  if (method === "providerAuthLoginGet") { respond(id, host.providerAuthLoginGet(params.loginId as string)); return; }
  if (method === "providerAuthLoginRespond") { respond(id, await host.providerAuthLoginRespond(params as unknown as ProviderAuthLoginRespondInput)); return; }
  if (method === "providerAuthLoginCancel") { respond(id, await host.providerAuthLoginCancel(params.loginId as string)); return; }
  if (method === "providerSourceSave") { respond(id, await host.providerSourceSave(params as unknown as ProviderSourceInput)); return; }
  if (method === "providerAuthLogout") { respond(id, await host.providerAuthLogout(params.providerId as string)); return; }
}
