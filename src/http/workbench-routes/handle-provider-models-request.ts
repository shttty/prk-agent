import type { IncomingMessage, ServerResponse } from "node:http";
import type { RequestContext } from "../listener/listener-state.ts";
import { HttpError } from "../request/create-error.ts";
import { readJsonBody } from "../request/read-json-body.ts";
import { nativeRequest } from "../request/validate-wire-params.ts";
import { gatewayResponse } from "../responses/reply-with-gateway-result.ts";

export async function handleProviderModelsRequest(ctx: RequestContext, request: IncomingMessage, response: ServerResponse, path: string, url: URL): Promise<void> {
  const method = path === "/api/settings/provider-models/list" ? "providerModelsList"
    : path === "/api/settings/provider-models/discover" ? "providerModelsDiscover"
    : path === "/api/settings/provider-models/apply" ? "providerModelsApply" : undefined;
  if (!method) throw new HttpError(404, "Unknown model operation.");
  if (request.method !== "POST") throw new HttpError(405, "Request method is not supported.");
  if (url.search) throw new HttpError(400, "Unexpected query.");
  const params = nativeRequest(ctx.limits, await readJsonBody(ctx.http, request), method);
  await gatewayResponse(ctx.http, response, "Provider models are unavailable.", () => ctx.gateway.call(method, params));
}
