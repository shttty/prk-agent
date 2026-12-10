import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import type { SkillLibraryContext, SkillLibraryEntry } from "../skill-types.ts";
import { age } from "../lifecycle/age-records.ts";
import { path as resolveOwnedPath } from "../documents/resolve-owned-path.ts";
import { frontmatter as parseSkillFrontmatter } from "../documents/parse-frontmatter.ts";

export function list(ctx: SkillLibraryContext): SkillLibraryEntry[] {
  age(ctx);
  const key = listingKey(ctx);
  if (ctx.listing?.key !== key) ctx.listing = { key, entries: readEntries(ctx) };
  return [...ctx.listing.entries];
}

/** Records plus each skill's SKILL.md and directory stat, so hand edits outside PRK change the key too. */
function listingKey(ctx: SkillLibraryContext): string {
  return JSON.stringify([ctx.records, ctx.records.map(({ name }) => [
    fileVersion(join(ctx.directory, name, "SKILL.md")), fileVersion(join(ctx.directory, name)),
  ])]);
}

function fileVersion(path: string): string {
  const file = statSync(path, { throwIfNoEntry: false });
  return file ? `${file.mtimeMs}:${file.size}` : "missing";
}

function readEntries(ctx: SkillLibraryContext): SkillLibraryEntry[] {
  return ctx.records.map(({ sessions, createdAt: _created, changedAt: _changed, promotionReady: _ready, ...record }) => {
    const content = readFileSync(resolveOwnedPath(ctx, record.name, "SKILL.md"), "utf8");
    const base = join(ctx.directory, record.name);
    const files = readdirSync(base, { recursive: true, withFileTypes: true }).filter((entry) => entry.isFile()).map((entry) => relative(base, join(entry.parentPath, entry.name))).sort();
    return { ...record, ...parseSkillFrontmatter(ctx, record.name, content), distinctSessions: sessions.length, content, files };
  }).sort((a, b) => a.name.localeCompare(b.name));
}
