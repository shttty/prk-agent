import type { ProviderLoginStatus } from "../../../src/gateway/wire/web-types.ts";

export const PROVIDER_AUTH_PATH = "/settings/provider-auth";
/** How often an unfinished login is read back; the Gateway reports progress only in its snapshot. */
export const LOGIN_POLL_MS = 400;
export const LOGIN_ACTIVE: ReadonlySet<ProviderLoginStatus> = new Set(["running", "waiting_input"]);
export const LOGIN_STATUS_TEXT = {
  running: "providerAuth.status.running",
  waiting_input: "providerAuth.status.waiting",
  succeeded: "providerAuth.status.success",
  failed: "providerAuth.status.failure",
  cancelled: "providerAuth.status.cancelled",
} as const satisfies Record<ProviderLoginStatus, string>;
