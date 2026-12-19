import type { IncomingMessage, ServerResponse } from "node:http";
import { report, toggle } from "./ui-telemetry-schema.ts";
import { Value } from "typebox/value";
import type { RequestContext } from "../listener/listener-state.ts";
import { HttpError } from "../request/create-error.ts";
import { readJsonBody } from "../request/read-json-body.ts";
import { responseJson } from "../responses/write-json.ts";

export async function handleUiTelemetry({ http, telemetry }: RequestContext, request: IncomingMessage, response: ServerResponse) {
  if (request.method === "GET") return responseJson(http, response, 200, telemetry);
  if (request.method !== "POST") throw new HttpError(405, "Request method is not supported.");
  const body = await readJsonBody(http, request);
  if (Value.Check(toggle, body)) {
    telemetry.enabled = body.enabled;
    return responseJson(http, response, 200, { enabled: telemetry.enabled });
  }
  if (!Value.Check(report, body)) throw new HttpError(400, "Invalid UI telemetry report.");
  if (telemetry.enabled) {
    telemetry.reports.push(body);
    if (telemetry.reports.length > 20) telemetry.reports.shift();
  }
  responseJson(http, response, 200, { accepted: telemetry.enabled });
}
