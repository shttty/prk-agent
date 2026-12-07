import { readFileSync } from "node:fs";
import type { AgentTool } from "@earendil-works/pi-agent-core";
import type { JsonValue } from "@earendil-works/pi-ai";
import { Type } from "typebox";
import { SKILL_TOOL_METADATA } from "../../plugins/skill-tools/tool-metadata.ts";
import type { SkillLibrary } from "../skill-library/skill-types.ts";
import { manageResultSchema, manageSchema } from "../skill-library/tools/skill-schema.ts";
import type { LearningChange } from "./review-types.ts";

const readSchema = Type.Object({
  path: Type.String({ minLength: 1, description: "Skill-relative path under the shared skill library (for example '<name>/SKILL.md')." }),
}, { additionalProperties: false });

const MAX_SKILL_READ_CHARS = 16_000;

/** Creates read/write AgentTools over Gateway-owned SkillLibrary for background review (no delete/remove_file). */
export function createSkillReviewTools(
  library: SkillLibrary,
  allowRead: boolean,
  onChange: (change: LearningChange) => void,
): AgentTool<any>[] {
  const manageTool: AgentTool<typeof manageSchema> = {
    name: SKILL_TOOL_METADATA.skill_manage.name,
    label: "Manage shared skill",
    description: `${SKILL_TOOL_METADATA.skill_manage.description} Background review supports create, patch, and write_file only (new skills land in staging).`,
    parameters: manageSchema,
    outputSchema: manageResultSchema,
    executionMode: "sequential",
    execute: async (_id, request, signal) => {
      signal?.throwIfAborted();
      if (request.action === "delete" || request.action === "remove_file") {
        throw new Error("Background learning review cannot delete skills or remove skill files.");
      }
      const result = library.manage(request);
      if ("skill" in result) {
        onChange({ kind: "skill", action: request.action, name: result.skill.name, scope: result.skill.scope, status: result.skill.status });
      }
      return { content: [{ type: "text" as const, text: JSON.stringify(result) }], structuredContent: result as JsonValue, details: result };
    },
  };
  if (!allowRead) return [manageTool];
  const readTool: AgentTool<typeof readSchema> = {
    name: SKILL_TOOL_METADATA.skill_read.name,
    label: "Read shared skill",
    description: "Read an existing shared skill file from the Gateway skill library before patching it.",
    parameters: readSchema,
    executionMode: "sequential",
    execute: async (_id, request, signal) => {
      signal?.throwIfAborted();
      const targetPath = library.readPath(request.path);
      const raw = readFileSync(targetPath, "utf8");
      const text = raw.length > MAX_SKILL_READ_CHARS ? `${raw.slice(0, MAX_SKILL_READ_CHARS)}\n...[truncated]` : raw;
      return { content: [{ type: "text" as const, text }], structuredContent: text, details: undefined };
    },
  };
  return [manageTool, readTool];
}
