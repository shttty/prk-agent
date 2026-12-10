import type { RequestContext } from "../listener/listener-state.ts";
import type { IncomingMessage } from "node:http";
import type { ServerResponse } from "node:http";
import { HttpError } from "../request/create-error.ts";
import { readJsonBody } from "../request/read-json-body.ts";
import { gatewayResponse } from "../responses/reply-with-gateway-result.ts";

export async function refreshModels(ctx: RequestContext, request: IncomingMessage, response: ServerResponse): Promise<void> {
  if (request.method !== "POST") throw new HttpError(405, "Request method is not supported.");
  const body = await readJsonBody(ctx.http, request);
  if (!body || typeof body !== "object" || Array.isArray(body) || Object.keys(body).length > 0) {
    throw new HttpError(400, "Model refresh request body must be an empty object.");
  }
  await gatewayResponse(ctx.http, response, "Model catalogs could not be refreshed by the Gateway.", () => ctx.gateway.call("modelCatalogRefresh", {}));
}
