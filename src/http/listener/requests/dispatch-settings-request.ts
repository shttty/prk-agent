import type { IncomingMessage, ServerResponse } from "node:http";
import type { RequestContext } from "../listener-state.ts";
import { handleKernelExecutionRequest } from "../../kernel-execution-routes/handle-kernel-execution-request.ts";
import { handleToolTitleRequest } from "../../tool-title-routes/handle-tool-title-request.ts";
import { handleSoulRequest } from "../../soul-routes/handle-soul-request.ts";
import { handleMetricsRequest } from "../../metrics-routes/handle-metrics-request.ts";
import { handleMainSpaceRequest } from "../../main-space-routes/handle-main-space-request.ts";
import { handleModelDefaultsRequest } from "../../workbench-routes/handle-model-defaults-request.ts";
import { handleProviderModelsRequest } from "../../workbench-routes/handle-provider-models-request.ts";
import { handleProviderAuthRequest } from "../../provider-auth-routes/handle-provider-auth-request.ts";

export async function dispatchSettingsRequest(
  ctx: RequestContext,
  request: IncomingMessage,
  response: ServerResponse,
  url: URL,
  path: string,
): Promise<boolean> {
  if (path === "/api/settings/main") { await handleMainSpaceRequest(ctx, request, response); return true; }
  if (path === "/api/settings/model-defaults") { await handleModelDefaultsRequest(ctx, request, response); return true; }
  if (path.startsWith("/api/settings/provider-models/")) {
    await handleProviderModelsRequest(ctx, request, response, path, url); return true;
  }
  if (path === "/api/settings/kernel-execution") { await handleKernelExecutionRequest(ctx, request, response); return true; }
  if (path === "/api/settings/tool-title") { await handleToolTitleRequest(ctx, request, response); return true; }
  if (path === "/api/settings/soul") { await handleSoulRequest(ctx, request, response); return true; }
  if (path === "/api/settings/metrics") { await handleMetricsRequest(ctx, request, response); return true; }
  if (path === "/api/settings/provider-sources" || path === "/api/settings/provider-auth" || path.startsWith("/api/settings/provider-auth/")) {
    await handleProviderAuthRequest(ctx, request, response, url);
    return true;
  }
  return false;
}
