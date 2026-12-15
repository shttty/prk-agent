import { t } from "../../i18n/assemble-i18n.ts";
import { STALE_NOTICE } from "./stale-notice.ts";
import { isTargetMismatch } from "./target-mismatch.ts";
import { toFailure } from "../../shell/page/to-failure.ts";
import type { FileStoreContext } from "./file-store-types.ts";

export async function save(ctx: FileStoreContext, path: string, force = false) {
  const file = ctx.files.get(path);
  if (!file || file.saving || file.content === file.original) return;
  // Read from another target than the session's current one, or already refused by the Gateway as such (also for
  // "overwrite"): never written, never retried; only a reload binds the draft's file to the current target.
  if (file.retargeted || file.epoch !== ctx.epoch) { ctx.patch(path, { retargeted: true, saveError: t(STALE_NOTICE) }); return; }
  const epoch = ctx.epoch;
  const content = file.content;
  ctx.patch(path, { saving: true });
  try {
    const meta: { last_modified?: string } = await ctx.api.post(`${ctx.base}/write`, { target: file.target, path, content, format: "text", ...(force || !file.lastModified ? {} : { expectedLastModified: file.lastModified }) });
    if (epoch !== ctx.epoch) return;
    ctx.patch(path, { saving: false, conflict: false, original: content, lastModified: meta.last_modified });
  } catch (cause) {
    const error = toFailure(cause);
    if (epoch !== ctx.epoch) return;
    if (isTargetMismatch(error)) { ctx.patch(path, { saving: false, retargeted: true, saveError: t(STALE_NOTICE) }); return; }
    ctx.patch(path, error.code === "CONFLICT" ? { saving: false, conflict: true } : { saving: false, error: "", saveError: error.message });
  }
}
