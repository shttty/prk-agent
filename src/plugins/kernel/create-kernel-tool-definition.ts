import { defineTool } from "@earendil-works/pi-coding-agent";
import type { Static } from "typebox";
import { pythonToolMetadata } from "../../kernel/describe-python-tool.ts";
import { bunParameters, pythonParameters } from "../../kernel/declaration/kernel-tool-schema.ts";
import { isCellMode } from "../../kernel/kernel-options.ts";
import type { KernelLanguage, PythonToolClient } from "../../kernel/kernel-types.ts";

/** Optional-title guidance; dropped from the declaration while tool titles make the title required. */
export const CELL_TITLE_HINT = "Give each cell a short title.";

export function createKernelToolDefinition(target: string, codeMode: boolean, execute?: PythonToolClient["tool"]["execute"], language: KernelLanguage = "python"): PythonToolClient["tool"] {
  const bun = language === "bun";
  const label = bun ? "Bun (JS/TS)" : "Python";
  const metadata = pythonToolMetadata(target, codeMode);
  const description = bun
    ? `Run JavaScript/TypeScript in the retained ${target} Bun kernel.`
    : `${metadata.description} Modes: thread (default, shared variables), async (top-level await, shared loop), isolated (separate process, copies inputs and outputs, same trust boundary). Use isolated for native calls or DNS that may hang. In thread and async cells, every top-level non-None expression displays automatically (not just the last line); omit print(...) for helpers, gateway calls, and bare labels.`;
  return defineTool({
    ...metadata,
    description: `${description} ${CELL_TITLE_HINT}`,
    label: `${label} (${target})`,
    promptSnippet: `Execute ${label} code in the retained ${target} kernel`,
    ...(bun ? {} : { promptGuidelines: [`Use a model terminal for interactive input; kernel input() is unsupported.`] }),
    parameters: bun ? bunParameters : pythonParameters,
    prepareArguments(args) {
      if (args && typeof args === "object" && !Array.isArray(args)) {
        let fields = args as Record<string, unknown>;
        const emptyInputs = Array.isArray(fields.inputs) && fields.inputs.length === 0;
        const emptyOutputs = fields.outputs === "";
        if (emptyInputs || emptyOutputs) {
          fields = { ...fields };
          if (emptyInputs) delete fields.inputs;
          if (emptyOutputs) delete fields.outputs;
        }
        if (bun && ["mode", "inputs", "outputs"].some((key) => Object.hasOwn(fields, key))) {
          throw Object.assign(new Error("Bun cells do not accept Python execution modes or isolated inputs/outputs."), { code: "INVALID_REQUEST", submitted: false });
        }
        // Pi drops optional nulls and coerces array and string values before validation.
        if (Object.hasOwn(fields, "mode") && !isCellMode(fields.mode)) {
          throw new Error("kernel_code mode must be thread, async or isolated when provided.");
        }
        if (Object.hasOwn(fields, "inputs") && (!Array.isArray(fields.inputs) || !fields.inputs.every((name) => typeof name === "string"))) {
          throw Object.assign(new Error("kernel_code inputs must be an array of strings when provided."), { code: "INVALID_REQUEST", submitted: false });
        }
        if (Object.hasOwn(fields, "outputs") && typeof fields.outputs !== "string") {
          throw Object.assign(new Error("kernel_code outputs must be a string when provided."), { code: "INVALID_REQUEST", submitted: false });
        }
        return fields as Static<typeof pythonParameters>;
      }
      return args as Static<typeof pythonParameters>; // Pi validates the remaining schema.
    },
    executionMode: "sequential",
    execute: execute ?? (async () => { throw new Error("Kernel execution is only available in a managed session."); }),
  });
}
