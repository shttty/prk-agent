import { t } from "../../../i18n/assemble-i18n.ts";
import { readJsonResponse } from "./read-json-response.ts";
import { RequestError } from "./request-error.ts";
import { reloadOnUnauthorized } from "./reload-on-unauthorized.ts";

export type RequestOptions = { method?: string; body?: string | Blob; headers?: Record<string, string>; timeoutMs?: number };

/** Same-origin JSON call: the parsed body, or a `RequestError` (status 0 when the network fails). */
export async function requestJson(path: string, { timeoutMs, method, body, headers }: RequestOptions = {}): Promise<unknown> {
  const request = new Request(new URL(path, location.href), {
    method, body,
    ...(timeoutMs === undefined ? {} : { signal: AbortSignal.timeout(timeoutMs) }),
    headers: {
      Accept: "application/json",
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...headers,
    },
  });
  let response: Response;
  let text: string;
  try {
    response = await fetch(request);
    text = await response.text();
  } catch (error) {
    if (request.signal.aborted) throw new RequestError(t("requests.error.timeout"), 0, { code: "TIMEOUT" }, { cause: error });
    if (!(error instanceof TypeError)) throw error;
    throw new RequestError(t("requests.error.connection"), 0, undefined, { cause: error });
  }
  if (response.status === 401) reloadOnUnauthorized();
  return readJsonResponse(text, response.status);
}
