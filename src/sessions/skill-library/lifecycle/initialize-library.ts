import { mkdirSync, readFileSync } from "node:fs";
import { Type } from "typebox";
import { Value } from "typebox/value";
import type { SkillLibraryContext } from "../skill-types.ts";
import { SKILL_NAME_PATTERN } from "../skill-constants.ts";
import { storedSchema } from "../tools/skill-schema.ts";
import { age } from "./age-records.ts";

export function initializeLibrary(ctx: SkillLibraryContext): void {
  mkdirSync(ctx.directory, { recursive: true, mode: 0o700 });
  try {
    const data: unknown = JSON.parse(readFileSync(ctx.file, "utf8"));
    const records: unknown = Array.isArray(data) ? data.map((item: unknown) => {
      if (typeof item !== "object" || item === null || Array.isArray(item)) return item;
      const { scope: _scope, ...record } = item as { scope?: unknown };
      return record;
    }) : data;
    if (!Value.Check(Type.Array(storedSchema), records) || records.some(({ name }) => !SKILL_NAME_PATTERN.test(name))) throw new Error("Invalid skill library document.");
    ctx.records = records;
  } catch (error) {
    if (!(error && typeof error === "object" && "code" in error && error.code === "ENOENT")) throw error;
  }
  age(ctx);
}
