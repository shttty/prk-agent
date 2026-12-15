import type { IncomingMessage, ServerResponse } from "node:http";
import { handlePageAuth } from "../auth/handle-page-auth.ts";
import type { ListenerContext } from "../listener/listener-state.ts";
import { validateBrowserRequest } from "../listener/validate-browser-request.ts";
import { HttpError } from "../request/create-error.ts";
import { API_HEADERS } from "../request/response-constants.ts";
import { serveStaticUi } from "./serve-static-ui.ts";

export async function handleUiRequest(ctx: ListenerContext, request: IncomingMessage, response: ServerResponse, url: URL): Promise<void> {
  validateBrowserRequest(ctx, request, false, { allowCrossSiteNavigation: true });
  if (!ctx.http.ui) {
    for (const [key, value] of Object.entries(API_HEADERS)) response.setHeader(key, value);
    throw new HttpError(404, "Endpoint not found.");
  }
  if (request.method !== "GET" && request.method !== "HEAD") {
    response.setHeader("Allow", "GET, HEAD");
    throw new HttpError(405, "Request method is not supported.");
  }
  if (await handlePageAuth(ctx, request, response, url)) return;
  await serveStaticUi(ctx, request, response, url);
}
