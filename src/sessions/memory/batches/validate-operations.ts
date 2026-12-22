import { Value } from "typebox/value";
import { WireError } from "../../../gateway/wire/create-error.ts";
import { MEMORY_ENTRY_DELIMITER } from "../memory-constants.ts";
import { HUMAN_REQUEST_SCHEMA, MEMORY_REQUEST_SCHEMA } from "../memory-schema.ts";
import type { MemoryOperation, MemoryContext } from "../memory-types.ts";
import type { LayerSettings } from "../layers/layer-types.ts";
import { scopeOf } from "../layers/scope-of.ts";
import { document } from "../documents/resolve-document-path.ts";

export function validateOperations(request: unknown, model?: { settings: LayerSettings; context: MemoryContext }): MemoryOperation[] {
  if (model) {
    if (!Value.Check(MEMORY_REQUEST_SCHEMA, request)) {
      throw new WireError("INVALID_REQUEST", "Each memory operation requires target, action, scope, existing, value and home. Batch unchanged; clarify before resubmitting.");
    }
    for (const [index, op] of request.operations.entries()) {
      const { layer } = document(model.settings, op.target, model.context);
      const scope = scopeOf(layer);
      const expected = scope === "none" ? "global" : scope;
      let allowed: boolean;
      if (op.existing === "space_only") {
        const home = op.home.trim();
        const external = home !== "" && !home.startsWith(":") && !model.settings.layers.some(({ name }) => name === home);
        allowed = op.value === "durable" && (op.action === "replace" || op.action === "remove")
          && (op.home === op.target || (op.action === "remove" && external));
      } else if (op.action === "remove") {
        allowed = op.home === ":discard" && op.value === "discardable" && ["obsolete", "duplicate", "explicit_forget"].includes(op.existing);
      } else {
        allowed = op.home === op.target && op.value === "durable" && op.existing === (op.action === "add" ? "none" : "same_fact_update");
      }
      if (!allowed || op.scope !== expected || (model.context.selected && scope !== model.context.selected)) {
        throw new WireError("INVALID_REQUEST", `Memory operations[${index}] ${op.action} to ${op.target} (${expected}) rejected: scope=${op.scope}, existing=${op.existing}, value=${op.value}, home=${op.home}. Batch unchanged; clarify before resubmitting.`);
      }
    }
  } else if (!Value.Check(HUMAN_REQUEST_SCHEMA, request)) {
    throw new WireError("INVALID_REQUEST", "Invalid memory request: supply a non-empty operations array of {target, action, content?, old_text?}. No operations were applied.");
  }
  return request.operations.map(({ target, action, content, old_text }, index) => {
    function invalid(reason: string): never {
      throw new WireError("INVALID_REQUEST", `memory operations[${index}] ${action} ${reason}. No operations were applied.`);
    }
    if (old_text !== undefined && !old_text.trim()) return invalid("old_text must not be blank");
    if (action === "remove") {
      if (old_text === undefined) return invalid("requires old_text");
      if (content !== undefined) return invalid("does not accept content");
      return { target, action, old_text };
    }
    if (content === undefined) return invalid("requires content");
    const entry = content.trim();
    if (!entry) return invalid("content must not be blank");
    if (entry.includes(MEMORY_ENTRY_DELIMITER)) return invalid("content cannot contain the entry delimiter (newline, §, newline)");
    if (action === "add") {
      if (old_text !== undefined) return invalid("does not accept old_text");
      return { target, action, content: entry };
    }
    if (old_text === undefined) return invalid("requires old_text");
    return { target, action, content: entry, old_text };
  });
}
