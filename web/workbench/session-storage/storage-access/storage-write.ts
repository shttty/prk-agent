import { t } from "../../../i18n/assemble-i18n.ts";
import type { StorageContext } from "../session-storage-types.ts";
import { notifyStorageFailure } from "./notify-storage-failure.ts";

export function storageWrite(ctx: StorageContext, key: string, value: unknown, persisted = value) {
  ctx.memoryStorage.set(key, value);
  try {
    globalThis.sessionStorage?.setItem(key, JSON.stringify(persisted));
  } catch {
    notifyStorageFailure(ctx, t("session.storage.write"));
  }
}
