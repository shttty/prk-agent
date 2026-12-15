import { t } from "../../../i18n/assemble-i18n.ts";
import { wireText } from "../../payloads/wire-text.ts";
import { RequestError } from "./request-error.ts";

/** The parsed body of a 2xx answer; any other status throws a `RequestError` made from the error body. */
export function readJsonResponse(text: string, status: number): unknown {
  let body: unknown;
  try { body = text.trim() ? JSON.parse(text) : {}; }
  catch {
    if (status >= 200 && status < 300) throw new Error(t("requests.error.parse"));
  }
  if (status >= 200 && status < 300) return body;
  throw new RequestError(wireText(body, t("requests.error.http", { status })), status, body);
}
