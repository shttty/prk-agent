import type { SkillLibraryEntry } from "../skill-library/skill-types.ts";
import type { ToolLibraryEntry } from "../../codemode/tool-library/library-types.ts";

const MAX_LISTED = 40;

/** Background crystallization instructions restricted strictly to the enabled Skill/Tool capabilities. */
export function learningReviewPrompt(input: {
  readonly skillEnabled: boolean;
  readonly toolEnabled: boolean;
  readonly existingSkills?: readonly SkillLibraryEntry[];
  readonly existingTools?: readonly ToolLibraryEntry[];
}): string {
  const { skillEnabled, toolEnabled } = input;
  const parts: string[] = [
    "PRK background skill/tool review",
    "Review the conversation with a high bar: save only takeaways that future sessions will hit again. Facts about the user or environment belong to memory, which this review leaves unchanged.",
  ];
  if (skillEnabled) {
    parts.push(
      "Skills (skill_manage): Save reusable multi-step procedures, verified workarounds, pitfalls, or task-class judgment. New skills land in staging. Prefer patching an existing active shared skill over creating a duplicate.",
    );
    const activeSkills = (input.existingSkills ?? []).filter((entry) => entry.status !== "archived").slice(0, MAX_LISTED);
    if (activeSkills.length) {
      parts.push(`Existing active shared skills: ${activeSkills.map((entry) => entry.name).join(", ")}.`);
    }
  }
  if (toolEnabled) {
    parts.push(
      "Python tools (prk_library_save): save reusable, deterministic, synchronous Python functions, each a plain self-contained top-level `def <name>(...)` with valid `imports` statements and nonblank `signature`/`docstring`/`reason`. Saved tools land in staging.",
    );
    const activeTools = (input.existingTools ?? []).filter((entry) => entry.status !== "archived").slice(0, MAX_LISTED);
    if (activeTools.length) {
      parts.push(`Existing active saved tools: ${activeTools.map((entry) => `${entry.name}${entry.signature}`).join(", ")}.`);
    }
  }
  parts.push("If nothing meets this bar, reply 'Nothing to save.' and stop immediately.");
  return parts.join("\n");
}
