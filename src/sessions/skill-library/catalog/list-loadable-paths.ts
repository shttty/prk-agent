import type { SkillLibraryContext } from "../skill-types.ts";
import { join } from "node:path";
import { age } from "../lifecycle/age-records.ts";

/** Loadable SKILL.md paths come from the records alone; reading the documents is list()'s job. */
export function paths(ctx: SkillLibraryContext): string[] {
  age(ctx);
  return ctx.records.filter((record) => record.status !== "archived").map((record) => record.name)
    .sort((a, b) => a.localeCompare(b)).map((name) => join(ctx.directory, name, "SKILL.md"));
}
