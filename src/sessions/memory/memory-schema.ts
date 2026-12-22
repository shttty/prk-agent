import { Type } from "typebox";

/** Layer names come from localmemory.toml; the store checks them against the current configuration. */
export const targetSchema = Type.String({ minLength: 1, maxLength: 32 });
const entry = { minLength: 1 };
const fields = {
  target: targetSchema,
  action: Type.Enum(["add", "replace", "remove"]),
  content: Type.Optional(Type.String({ ...entry, description: "New entry for add/replace" })),
  old_text: Type.Optional(Type.String({ ...entry, description: "Substring matching one entry for replace/remove" })),
};
const strict = { additionalProperties: false };
const batch = { minItems: 1 };
export const HUMAN_REQUEST_SCHEMA = Type.Object({ operations: Type.Array(Type.Object(fields, strict), batch) }, strict);
const modelOperation = Type.Object({
  ...fields,
  scope: Type.Enum(["global", "project", "instance", "unresolved"], { description: "Where the fact applies" }),
  existing: Type.Enum(["none", "same_fact_update", "obsolete", "duplicate", "explicit_forget", "keep", "space_only", "unresolved"], { description: "Status of the existing entry or space_only for capacity management" }),
  value: Type.Enum(["durable", "current_turn", "discardable", "unresolved"]),
  home: Type.String({ minLength: 1, maxLength: 100, description: "Best layer name, specific alternative destination, :discard for retirement, or :unresolved" }),
}, strict);
const operations = Type.Array(modelOperation, batch);
export const MEMORY_REQUEST_SCHEMA = Type.Object({ operations }, strict);
export const MAIN_MEMORY_SCHEMA = Type.Object({
  query: Type.Optional(Type.Enum(["directory", "read"])),
  layer: Type.Optional(targetSchema),
  instance: Type.Optional(Type.String({ minLength: 1 })),
  project: Type.Optional(Type.String({ minLength: 1 })),
  operations: Type.Optional(operations),
}, strict);

const named = Type.Object({ id: Type.String(), name: Type.String() }, strict);
const usage = Type.Object({
  target: targetSchema, instance: Type.Optional(Type.String()), project: Type.Optional(Type.String()),
  chars: Type.Integer({ minimum: 0 }), limit: Type.Integer({ minimum: 0 }), soft: Type.Boolean(), overLimit: Type.Boolean(),
}, strict);
export const savedSchema = Type.Object({ usage: Type.Array(usage), message: Type.String() }, strict);
export const mainResultSchema = Type.Union([
  savedSchema,
  Type.Object({ projects: Type.Array(named), instances: Type.Array(named),
    layers: Type.Array(Type.Object({ name: targetSchema, scope: Type.Enum(["instance", "project"]) }, strict)) }, strict),
  Type.Object({ ...usage.properties, entries: Type.Array(Type.String()) }, strict),
]);
