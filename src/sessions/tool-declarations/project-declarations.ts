import type { DeclarationInput, ToolDeclarations } from "./declaration-types.ts";
import { renderCodeCatalog } from "./code-catalog/render-code-catalog.ts";
import { describeTools } from "./describe-tools.ts";
import { META_TOOL_NAMES } from "./meta-tool-names.ts";
import { KERNEL_CELL_TOOLS } from "../../plugins/kernel/register-cell-tools.ts";

export function projectDeclarations({ mode, tools, inlineBudget }: DeclarationInput): ToolDeclarations {
  const enabled = tools.filter((tool) => tool.enabled && tool.exposure !== "hidden" && !Object.hasOwn(META_TOOL_NAMES, tool.name));
  const hidden = enabled.filter((tool) => !tool.native && (mode === "code"
    ? tool.name !== "kernel_code" && tool.name !== "kernel_language" && tool.name !== "kernel_memory" && tool.name !== "kernel_memory_decide" && !Object.hasOwn(KERNEL_CELL_TOOLS, tool.name)
    : (tool.lazy || tool.exposure === "deferred") && tool.callable && tool.exposure !== "model-only"));
  const listedOnDemand = hidden.filter((tool) => tool.exposure !== "deferred");
  const hiddenNames = new Set(hidden.map((tool) => tool.name));
  const declared = enabled.filter((tool) => !hiddenNames.has(tool.name)).map((tool) => tool.name);
  if (mode === "direct" && hidden.length) declared.push(...Object.keys(META_TOOL_NAMES));
  const callable = enabled.filter((tool) => tool.callable);
  const catalog = mode === "code" && callable.length ? renderCodeCatalog(callable, inlineBudget) : undefined;
  // In code mode a stub carries the guidelines of its tool, as Pi's codemode declarations do; the system prompt rules only cover the declared tools.
  const guidelineTools = mode === "code" ? enabled.filter((tool) => declared.includes(tool.name)) : enabled.filter((tool) => tool.exposure !== "deferred");
  const guidelines = [...new Set(guidelineTools.flatMap((tool) => tool.promptGuidelines ?? []))];
  return {
    declared,
    hidden,
    prompt: [
      ...(catalog ? [catalog.text] : mode === "direct" && listedOnDemand.length ? ["On-demand tools:", describeTools(listedOnDemand)] : []),
      ...(mode === "direct" && hidden.length ? ["Call declared tools directly. For on-demand tools, inspect with tool_search, then execute with tool_call. The declaration list stays fixed."] : []),
      ...guidelines,
    ].join("\n"),
  };
}
