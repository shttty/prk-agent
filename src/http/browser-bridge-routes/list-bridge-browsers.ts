import type { IncomingMessage, ServerResponse } from "node:http";
import type { ListenerContext } from "../listener/listener-state.ts";
import { HttpError } from "../request/create-error.ts";
import { responseJson } from "../responses/write-json.ts";

export function listBridgeBrowsers(ctx: ListenerContext, request: IncomingMessage, response: ServerResponse): void {
  if (request.method !== "GET") {
    response.setHeader("Allow", "GET");
    throw new HttpError(405, "Request method is not supported.");
  }
  responseJson(ctx.http, response, 200, { browsers: ctx.browserBridge.list() });
}
