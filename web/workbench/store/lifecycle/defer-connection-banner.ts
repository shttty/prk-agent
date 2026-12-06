import type { StoreContext } from "../store-context-types.ts";
import type { Banner } from "../store-types.ts";

/** Holds transient connection banners while hidden or inside the foreground resume grace window. */
export function deferConnectionBanner(ctx: StoreContext, banner: Banner): boolean {
  if (ctx.resumeBannerTimer === undefined && globalThis.document?.visibilityState !== "hidden") return false;
  ctx.deferredConnectionBanner = banner;
  return true;
}
