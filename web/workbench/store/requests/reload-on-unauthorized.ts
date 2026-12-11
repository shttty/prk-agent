const RELOAD_KEY = "prk-auth-reload-at";
const RELOAD_COOLDOWN_MS = 2000;

/** Reloads into the HTTP login page when a session cookie expires or rotates, guarded against reload loops. */
export function reloadOnUnauthorized(): void {
  const loc = globalThis.location;
  if (!loc || typeof loc.reload !== "function") return;
  try {
    const now = Date.now();
    const last = Number(globalThis.sessionStorage?.getItem(RELOAD_KEY) ?? "0");
    if (Number.isFinite(last) && now - last < RELOAD_COOLDOWN_MS) return;
    globalThis.sessionStorage?.setItem(RELOAD_KEY, String(now));
  } catch { /* storage may be unavailable */ }
  loc.reload();
}
