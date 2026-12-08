import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { ToolLibrary } from "../../../src/codemode/tool-library/assemble-tool-library.ts";

test("tool library validates names and reasons on save and disk load", (t) => {
  const home = mkdtempSync(join(tmpdir(), "prk-tool-library-"));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  const library = new ToolLibrary(home);
  const source = { name: "_inc", source: "def _inc(x): return x + 1", signature: "(x)", docstring: "Increment an integer.", imports: [], reason: "  reusable  " };
  assert.throws(() => library.save({ ...source, name: " _inc" }), /valid Python identifier/);
  assert.throws(() => library.save({ ...source, reason: " \t" }), /nonblank reason/);
  assert.deepEqual(library.list(), []);
  assert.equal(library.save(source).reason, "reusable");
  assert.equal(new ToolLibrary(home).list()[0].name, "_inc");
  const file = join(library.directory, "library.json");
  const [stored] = JSON.parse(readFileSync(file, "utf8"));
  for (const fields of [{ name: "_inc\n" }, { reason: " \t" }]) {
    writeFileSync(file, JSON.stringify([{ ...stored, ...fields }]));
    assert.throws(() => new ToolLibrary(home), /Invalid tool library document/);
  }
});
