import type { IncomingMessage, ServerResponse } from "node:http";
import type { RequestContext } from "../listener/listener-state.ts";
import { HttpError } from "../request/create-error.ts";
import { readJsonBody } from "../request/read-json-body.ts";
import { exactKeys } from "../request/inspect-request-keys.ts";
import { nativeRequest } from "../request/validate-wire-params.ts";
import { gatewayResponse } from "../responses/reply-with-gateway-result.ts";

export async function handleEntryRequest(ctx: RequestContext, request: IncomingMessage, response: ServerResponse, url: URL): Promise<void> {
  if (url.search) throw new HttpError(400, "Entry routes do not accept query parameters.");
  const { gateway, http, limits } = ctx;
  if (url.pathname === "/api/entries") {
    if (request.method !== "GET") throw new HttpError(405, "List entries with GET.");
    await gatewayResponse(http, response, "Entries could not be read.", () => gateway.call("entry_list", {}));
    return;
  }
  const route = /^\/api\/entries\/([^/]+)\/(bind|rename)$/.exec(url.pathname);
  if (!route) throw new HttpError(404, "Endpoint not found.");
  if (request.method !== "POST") throw new HttpError(405, "Change entries with POST.");
  let entryId: string;
  try { entryId = decodeURIComponent(route[1]!); }
  catch { throw new HttpError(400, "Entry ID contains invalid percent encoding."); }
  const binding = route[2] === "bind";
  const method = binding ? "entry_bind" : "entry_rename";
  const body = await readJsonBody(http, request);
  if (!exactKeys(body, [binding ? "sessionId" : "label"])) throw new HttpError(400, "Invalid entry mutation body.");
  const params = nativeRequest(limits, { ...body, entryId }, method);
  await gatewayResponse(http, response, "Entry could not be changed.", () => gateway.call(method, params));
}
