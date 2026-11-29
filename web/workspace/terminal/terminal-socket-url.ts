import type { PageApi } from "../../shell/page/page-types.ts";

export function terminalSocketUrl(api: PageApi, sessionId: string, name: string, generation: string | null, shells: { shell: string; fallbackShell: string }) {
  const url = new URL(`${api.root}/sessions/${encodeURIComponent(sessionId)}/terminals/${encodeURIComponent(name)}/ws`, window.location.href);
  url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
  if (generation !== null) url.searchParams.set("generation", generation);
  else for (const [key, value] of Object.entries(shells)) if (value) url.searchParams.set(key, value);
  return url;
}
