import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { SkillLibrary } from "../../../src/sessions/skill-library/assemble-skill-library.ts";
import { DEFAULT_LIMITS_OPTIONS } from "../../../src/config/limits/limits-options.ts";
import { routeCodeModePath } from "../../../src/http/resource-routes/parse-resource-route.ts";
import { validateRequest } from "../../../src/gateway/wire/validate-request.ts";

const document = { action: "create", description: "Do it", whenToUse: "When needed", evidence: "Verified", procedure: ["Start"], pitfalls: [], verification: [] };

test("every non-archived shared skill loads", (t) => {
  const home = mkdtempSync(join(tmpdir(), "prk-skill-library-"));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  const original = new SkillLibrary(home);
  assert.throws(() => original.manage({ ...document, name: "path/traversal" }), /Invalid skill name/);
  for (const name of ["box", "project", "old"]) original.manage({ ...document, name });
  original.change("promote", "project");
  original.change("archive", "old");
  assert.deepEqual(new SkillLibrary(home).paths(), ["box", "project"].map((name) => join(home, "skills", name, "SKILL.md")));
});

test("old skill scope commands are not part of HTTP or socket dispatch", () => {
  assert.equal(routeCodeModePath(DEFAULT_LIMITS_OPTIONS, "/api/skills/box/scope"), undefined);
  assert.throws(() => validateRequest({ v: 1, id: 1, method: "skillsScope", params: { name: "box", scope: "global" } }), { code: "UNSUPPORTED_METHOD" });
});
