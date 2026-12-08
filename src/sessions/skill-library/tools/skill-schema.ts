import { Type } from "typebox";
import { textField } from "./create-text-schema.ts";
import { stepsSchema } from "./create-step-schema.ts";

const nameSchema = Type.String({ minLength: 1, maxLength: 64 });
export const storedSchema = Type.Object({
  name: nameSchema,
  status: Type.Union([Type.Literal("staging"), Type.Literal("promoted"), Type.Literal("archived")]),
  manual: Type.Boolean(), promotionReady: Type.Boolean(), sessions: Type.Array(Type.String()), createdAt: Type.String(), changedAt: Type.String(), lastUsedAt: Type.Optional(Type.String()),
}, { additionalProperties: false });

export const skillSectionSchemas = {
  description: textField(1024),
  whenToUse: textField(4096),
  evidence: textField(8192),
  procedure: stepsSchema(1),
  pitfalls: stepsSchema(0),
  verification: stepsSchema(0),
};
const { description, whenToUse, evidence, procedure, pitfalls, verification } = skillSectionSchemas;

export const manageSchema = Type.Object({
  action: Type.Enum(["create", "patch", "write_file", "remove_file", "delete"], {
    description: "create: six document fields; patch: section/value; file actions: path and content for writes",
  }),
  name: nameSchema,
  description: Type.Optional({ ...description, description: "Context pointer: front-load what the skill does and one trigger per distinct branch." }),
  whenToUse: Type.Optional(whenToUse),
  evidence: Type.Optional(evidence),
  procedure: Type.Optional({ ...procedure, description: "Ordered positive steps; leave one-command or one-file lookups to the environment." }),
  pitfalls: Type.Optional(pitfalls),
  verification: Type.Optional({ ...verification, description: "Checkable, exhaustive completion criteria." }),
  section: Type.Optional(Type.Enum(Object.keys(skillSectionSchemas) as (keyof typeof skillSectionSchemas)[])),
  value: Type.Optional(Type.Union([Type.String(), Type.Array(Type.String())], { description: "Patch: match the section's type and limits" })),
  path: Type.Optional(Type.String({ description: "Skill-relative path for a supporting file" })),
  content: Type.Optional(Type.String()),
}, { additionalProperties: false });

export const manageResultSchema = Type.Union([
  Type.Object({ deleted: nameSchema }, { additionalProperties: false }),
  Type.Object({ skill: Type.Object({
    name: nameSchema, description, whenToUse, evidence,
    status: storedSchema.properties.status, manual: storedSchema.properties.manual,
    distinctSessions: Type.Integer({ minimum: 0 }), lastUsedAt: storedSchema.properties.lastUsedAt,
    content: Type.String(), body: Type.String(), files: Type.Array(Type.String()),
  }, { additionalProperties: false }) }, { additionalProperties: false }),
]);
