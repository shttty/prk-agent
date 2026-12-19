import { object } from "../../gateway/wire/is-record.ts";
import type { LayerScope, LayerSpec } from "../../sessions/memory/layers/layer-types.ts";
import { scopeOf } from "../../sessions/memory/layers/scope-of.ts";
import type { HostedExtensionUI } from "../../sessions/extension-ui/ui-types.ts";

/** SDK argument failures may have only part of a proposal. Keep the notice independent of entry bodies. */
export function reportRejection(ui: HostedExtensionUI | undefined, binding: LayerScope, layers: readonly LayerSpec[], args: unknown): void {
  if (object(args) && args.query && !args.operations) return;
  const operations: unknown[] = object(args) && Array.isArray(args.operations) ? args.operations : [];
  const project = object(args) && typeof args.project === "string" ? args.project : binding.project;
  const instance = object(args) && typeof args.instance === "string" ? args.instance : binding.instance;
  const proposals = new Set<string>();
  for (const op of operations) {
    if (!object(op)) continue;
    const layer = layers.find((item) => item.name === op.target);
    const scope = layer && scopeOf(layer);
    const target = scope === "project" ? `project:${project ?? "?"}` : scope === "instance" ? `instance:${instance}` : layer ? "global" : "?";
    const home = typeof op.home === "string" && op.home.trim() && op.home !== ":unresolved" ? op.home.slice(0, 100) : "?";
    const action = typeof op.action === "string" ? op.action.slice(0, 12) : "?";
    const fact = typeof op.scope === "string" ? op.scope.slice(0, 12) : "?";
    proposals.add(`${action} ${layer?.name ?? "?"} [${target}] · ${fact} → ${home}`);
  }
  ui?.notice({ message: "Memory batch rejected.", details: {
    reason: "memories-rejected", count: operations.length, proposals: [...proposals].join("; ") || "?",
  } }, "warning");
}
