import type { SkillLibraryContext } from "../skill-types.ts";
import { join } from "node:path";
import { list } from "./list.ts";

export function paths(ctx: SkillLibraryContext): string[] {
  return list(ctx).filter((entry) => entry.status !== "archived")
    .map((entry) => join(ctx.directory, entry.name, "SKILL.md"));
}
