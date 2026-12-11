import type { RequestContext } from "../listener/listener-state.ts";
import type { ServerResponse } from "node:http";
import { HttpError } from "../request/create-error.ts";
import { nativeRequest } from "../request/validate-wire-params.ts";
import { gatewayResponse } from "../responses/reply-with-gateway-result.ts";

const ALLOWED_KEYS = new Set(["before", "through", "throughEntryId"]);

export async function readHistoryPage(ctx: RequestContext, response: ServerResponse, sessionId: string, url: URL): Promise<void> {
  const query: Record<string, string | null> = {};
  for (const key of url.searchParams.keys()) {
    if (!ALLOWED_KEYS.has(key) || Object.hasOwn(query, key) || url.searchParams.getAll(key).length !== 1) {
      throw new HttpError(400, "History page accepts at most one each of before, through, and throughEntryId.");
    }
    const value = url.searchParams.get(key);
    query[key] = key === "through" && value === "" ? null : value;
  }
  if (!Object.keys(query).length) {
    throw new HttpError(400, "History page requires at least one of before, through, or throughEntryId.");
  }
  const params = nativeRequest(ctx.limits, query, "historyPage", sessionId);
  await gatewayResponse(ctx.http, response, "History page is unavailable from the Gateway.", () => ctx.gateway.call("historyPage", { sessionId, ...params }));
}
