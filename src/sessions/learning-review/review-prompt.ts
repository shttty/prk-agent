import type { SkillLibraryEntry } from "../skill-library/skill-types.ts";
import type { ToolLibraryEntry } from "../../codemode/tool-library/library-types.ts";
import type { LearningScope } from "./review-types.ts";

const MAX_LISTED = 40;

/** Background crystallization instructions restricted strictly to the enabled Skill/Tool capabilities. */
export function learningReviewPrompt(input: {
  readonly scope: LearningScope;
  readonly skillEnabled: boolean;
  readonly toolEnabled: boolean;
  readonly existingSkills?: readonly SkillLibraryEntry[];
  readonly existingTools?: readonly ToolLibraryEntry[];
}): string {
  const { scope, skillEnabled, toolEnabled } = input;
  const parts: string[] = [
    "PRK background skill/tool review",
    "Review the conversation with a high bar. Save ONLY genuinely reusable takeaways that future sessions will hit again. Do NOT save one-off task logs, single-command lookups, volatile paths, or personal/environment facts (memory is not editable in this review).",
  ];
  if (skillEnabled) {
    const scopeHint = [
      `instance:${scope.instance} for this machine`,
      scope.project ? `project:${scope.project} for this project` : "project:<projectId> when scoped to one project",
      "global only for genuinely portable procedures",
    ].join("; ");
    parts.push(
      `Skills (skill_manage): Save reusable multi-step procedures, verified workarounds, pitfalls, or task-class judgment. Scope choices: ${scopeHint}. New skills land in staging. Prefer patching an existing active shared skill over creating a duplicate.`,
    );
    const activeSkills = (input.existingSkills ?? []).filter((entry) => entry.status !== "archived").slice(0, MAX_LISTED);
    if (activeSkills.length) {
      parts.push(`Existing active shared skills: ${activeSkills.map((entry) => `${entry.name} [${entry.scope}]`).join(", ")}.`);
    }
  }
  if (toolEnabled) {
    parts.push(
      "Python tools (prk_library_save): Save ONLY genuinely reusable, deterministic, synchronous Python functions (single top-level `def <name>(...)`, no `async def`, no decorators, no closures, valid `imports` statements, nonblank `signature`/`docstring`/`reason`). Skip trivial wrappers or task-specific scripts. Saved tools land in staging.",
    );
    const activeTools = (input.existingTools ?? []).filter((entry) => entry.status !== "archived").slice(0, MAX_LISTED);
    if (activeTools.length) {
      parts.push(`Existing active saved tools: ${activeTools.map((entry) => `${entry.name}${entry.signature}`).join(", ")}.`);
    }
  }
  parts.push("If nothing meets this bar, reply 'Nothing to save.' and stop immediately.");
  return parts.join("\n");
}
