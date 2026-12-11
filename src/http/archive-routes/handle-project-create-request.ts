import type { IncomingMessage, ServerResponse } from "node:http";
import type { RequestContext } from "../listener/listener-state.ts";
import { HttpError } from "../request/create-error.ts";
import { readJsonBody } from "../request/read-json-body.ts";
import { nativeRequest } from "../request/validate-wire-params.ts";
import { gatewayResponse } from "../responses/reply-with-gateway-result.ts";

export async function handleProjectCreateRequest(ctx: RequestContext, request: IncomingMessage, response: ServerResponse): Promise<void> {
  if (request.method !== "POST") throw new HttpError(405, "Request method is not supported.");
  const body = await readJsonBody(ctx.http, request);
  const params = nativeRequest(ctx.limits, body, "createProject");
  await gatewayResponse(ctx.http, response, "Project creation failed.", () => ctx.gateway.call("createProject", params));
}
