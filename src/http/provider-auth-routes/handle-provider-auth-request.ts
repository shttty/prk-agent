import type { IncomingMessage, ServerResponse } from "node:http";
import type { RequestContext } from "../listener/listener-state.ts";
import { HttpError } from "../request/create-error.ts";
import { readJsonBody } from "../request/read-json-body.ts";
import { nativeRequest } from "../request/validate-wire-params.ts";
import { gatewayResponse } from "../responses/reply-with-gateway-result.ts";
import { parseProviderAuthRoute } from "./parse-provider-auth-route.ts";

export async function handleProviderAuthRequest(ctx: RequestContext, request: IncomingMessage, response: ServerResponse, url: URL): Promise<void> {
  const route = parseProviderAuthRoute(ctx.limits, url.pathname);
  if (!route) throw new HttpError(404, "Endpoint not found.");
  if (url.search) throw new HttpError(400, "Query parameters are not supported for this endpoint.");

  if (route.action === "list") {
    if (request.method !== "GET") throw new HttpError(405, "Request method is not supported.");
    await gatewayResponse(ctx.http, response, "Provider auth status is unavailable from the Gateway.", () =>
      ctx.gateway.call("providerAuthList", {}));
    return;
  }
  if (route.action === "loginGet") {
    if (request.method !== "GET") throw new HttpError(405, "Request method is not supported.");
    const params = nativeRequest(ctx.limits, { loginId: route.loginId }, "providerAuthLoginGet");
    await gatewayResponse(ctx.http, response, "Provider login status is unavailable from the Gateway.", () =>
      ctx.gateway.call("providerAuthLoginGet", params));
    return;
  }
  if (request.method !== "POST") throw new HttpError(405, "Request method is not supported.");
  const body = await readJsonBody(ctx.http, request);

  if (route.action === "save") {
    const params = nativeRequest(ctx.limits, body, "providerSourceSave");
    await gatewayResponse(ctx.http, response, "PROVIDER_SAVE_FAILED", () => ctx.gateway.call("providerSourceSave", params));
    return;
  }
  if (route.action === "loginStart") {
    const params = nativeRequest(ctx.limits, body, "providerAuthLoginStart");
    await gatewayResponse(ctx.http, response, "Provider login could not be started.", () =>
      ctx.gateway.call("providerAuthLoginStart", params));
    return;
  }
  if (route.action === "loginRespond") {
    if (!body || typeof body !== "object" || Array.isArray(body) || "loginId" in body) {
      throw new HttpError(400, "Invalid login response payload.");
    }
    const params = nativeRequest(ctx.limits, { ...body, loginId: route.loginId }, "providerAuthLoginRespond");
    await gatewayResponse(ctx.http, response, "Provider login response could not be delivered.", () =>
      ctx.gateway.call("providerAuthLoginRespond", params));
    return;
  }
  if (route.action === "loginCancel") {
    if (!body || typeof body !== "object" || Array.isArray(body) || Object.keys(body).length > 0) {
      throw new HttpError(400, "Cancel request body must be an empty object.");
    }
    const params = nativeRequest(ctx.limits, { loginId: route.loginId }, "providerAuthLoginCancel");
    await gatewayResponse(ctx.http, response, "Provider login could not be cancelled.", () =>
      ctx.gateway.call("providerAuthLoginCancel", params));
    return;
  }
  const params = nativeRequest(ctx.limits, body, "providerAuthLogout");
  await gatewayResponse(ctx.http, response, "Provider logout could not be completed.", () =>
    ctx.gateway.call("providerAuthLogout", params));
}
