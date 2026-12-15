import { t } from "../../../i18n/assemble-i18n.ts";
import type { AbsoluteListing, TargetConnection } from "../../../../src/gateway/wire/web-types.ts";
import type { StoreContext } from "../store-context-types.ts";
import { postJson } from "../requests/post-json.ts";
import { isRecord } from "../../payloads/is-record.ts";

export async function browseTarget(ctx: StoreContext, connection: TargetConnection, path: string): Promise<AbsoluteListing> {
  const result = await postJson(`${ctx.apiRoot}/targets/browse`, { connection, path });
  if (!isRecord(result) || !Array.isArray(result.entries)) throw new Error(t("targets.browse.invalid"));
  // External input boundary: the Gateway's directory listing; entries were checked to be a list above.
  return result as unknown as AbsoluteListing;
}
