import type { KernelLanguage } from "../../../../kernel/kernel-types.ts";

export function renderGatewayCalls(language: KernelLanguage): string {
  if (language === "bun") return "Call tools with await gateway.<tool>(args) or await gateway.call(name, args). Discovery: gateway.describe() lists callable tools, gateway.describe(name) gives the full Python stub, and gateway.search(query, limit) finds matching stubs. Await discovery calls too. Results are structured values or literal text; failures throw.";
  return "Call tools with gateway.<tool>(**args) or gateway.call(name, args); for tools named call, describe or search use gateway.call. Discovery: gateway.describe() lists callable tools, gateway.describe(name) gives the full Python stub, and gateway.search(query, limit=8) finds matching stubs, including unlisted tools. Inspect an unfamiliar tool before calling it. Use gateway and host.call results as returned: structured content arrives as native Python values, otherwise literal text. An Any stub declares no output schema. Failures raise exceptions.";
}
