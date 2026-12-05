import { normalizeBrowserName } from "../../browser-bridge/normalize-browser-name.ts";
import { HttpError } from "../request/create-error.ts";

export function parseBrowserBridgeQuery(url: URL): void {
  const value = url.searchParams.get("name");
  const name = value === null ? undefined : normalizeBrowserName(value);
  if (url.searchParams.size !== 1 || name === undefined) {
    throw new HttpError(400, "Browser bridge requires one valid name query parameter.");
  }
  url.searchParams.set("name", name);
}
