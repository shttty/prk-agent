import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { SkillLibrary } from "../../../src/sessions/skill-library/assemble-skill-library.ts";
import { DEFAULT_LIMITS_OPTIONS } from "../../../src/config/limits/limits-options.ts";
import { routeCodeModePath } from "../../../src/http/resource-routes/parse-resource-route.ts";
import { validateRequest } from "../../../src/gateway/wire/validate-request.ts";

const document = { action: "create", description: "Do it", whenToUse: "When needed", evidence: "Verified", procedure: ["Start"], pitfalls: [], verification: [] };

test("old instance and project records load globally and the next write drops their scope", (t) => {
  const home = mkdtempSync(join(tmpdir(), "prk-skill-library-"));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  const original = new SkillLibrary(home);
  assert.throws(() => original.manage({ ...document, name: "path/traversal" }), /Invalid skill name/);
  for (const name of ["box", "project", "old"]) original.manage({ ...document, name });
  original.change("promote", "project");
  original.change("archive", "old");
  const file = join(home, "skills", "library.json");
  const records = JSON.parse(readFileSync(file, "utf8"));
  const scopes = { box: "instance:removed", project: "project:removed", old: "global" };
  writeFileSync(file, JSON.stringify(records.map((record) => ({ ...record, scope: scopes[record.name] }))));

  const library = new SkillLibrary(home);
  assert.deepEqual(library.paths(), ["box", "project"].map((name) => join(home, "skills", name, "SKILL.md")));
  assert.ok(library.list().every((entry) => !Object.hasOwn(entry, "scope")));
  library.manage({ action: "patch", name: "box", section: "description", value: "Updated" });
  assert.ok(JSON.parse(readFileSync(file, "utf8")).every((record) => !Object.hasOwn(record, "scope")));
});

test("old skill scope commands are not part of HTTP or socket dispatch", () => {
  assert.equal(routeCodeModePath(DEFAULT_LIMITS_OPTIONS, "/api/skills/box/scope"), undefined);
  assert.throws(() => validateRequest({ v: 1, id: 1, method: "skillsScope", params: { name: "box", scope: "global" } }), { code: "UNSUPPORTED_METHOD" });
});
