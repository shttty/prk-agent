import assert from "node:assert/strict";
import { test } from "node:test";
import { gatewayFixture, text } from "../../fixtures/gateway/assemble-gateway.mjs";

const NOTICE = /^\[PRK\] /m;

test("preinstalled functions live in __prk__; a shadowed global is announced once and never silently restored", async (t) => {
  let modelResults;
  const f = await gatewayFixture(t, { answer({ messages }) {
    modelResults = messages.filter((message) => message.role === "toolResult").map(text);
  } });
  await f.stageArtifacts();
  const id = await f.create();
  const cell = async (code, extra = {}) => {
    const receipt = await f.send(id, `TOOL ${JSON.stringify({ name: "kernel_code", args: { code, ...extra } })}`);
    assert.equal((await f.complete(id, receipt)).status, "completed");
    return text(f.state(id).messages.findLast((message) => message.role === "toolResult"));
  };

  const intact = await cell(`import sys
names = ["read", "write", "edit", "grep", "bash", "phase", "tool", "library_sync", "tool_bin", "disk_usage", "gateway"]
print("MODULE", sys.modules["__prk__"] is __prk__, all(globals()[name] is getattr(__prk__, name) for name in names))
from __prk__ import read as again
print("IMPORT", again is read)`);
  assert.match(intact, /^MODULE True True$/m, intact);
  assert.match(intact, /^IMPORT True$/m, intact);
  assert.doesNotMatch(intact, NOTICE, "an untouched namespace gets no notice");

  const raw = await cell("values = iter([1, 2])\nprint(next(values))\nprint(next(values))");
  assert.doesNotMatch(raw, NOTICE);
  assert.deepEqual(modelResults.map((output) => output.match(/^\[PRK\] /gm)?.length ?? 0), [0, 1]);

  const shadowed = await cell("import pathlib as grep\nprint('MODULE_GREP', hasattr(grep, 'Path'))");
  assert.match(shadowed, /^MODULE_GREP True$/m, shadowed);
  assert.match(shadowed, /^\[PRK\] .*`__prk__\.grep\(/m, shadowed);
  assert(shadowed.lastIndexOf("[PRK]") > shadowed.indexOf("MODULE_GREP"), "the notice closes the cell's output");

  const usable = await cell("PATH = 'a.txt'\n__prk__.write(PATH, 'alpha\\n')\nprint('MATCHES', __prk__.grep('alpha', PATH)['matches'])");
  assert.match(usable, /^MATCHES 1$/m, usable);
  assert.doesNotMatch(usable, NOTICE, "the same overwrite is announced once");

  const restored = await cell("from __prk__ import grep\nprint('BACK', grep is __prk__.grep)");
  assert.match(restored, /^BACK True$/m);
  assert.doesNotMatch(restored, NOTICE);
  assert.match(await cell("import pathlib as grep"), NOTICE, "a new overwrite is announced again");

  const deleted = await cell("del read");
  assert.match(deleted, /`read` was overwritten or deleted/, deleted);
  assert.match(await cell("print('LINE', __prk__.read(PATH)['text'].rstrip('\\n'))"), /^LINE alpha$/m);
  assert.doesNotMatch(await cell("from __prk__ import read\nprint('READ', read is __prk__.read)"), NOTICE);

  const many = await cell("bash = 1\nphase = 2\nKEEP = 41");
  assert.match(many, /^\[PRK\] .*`bash`.*`phase`/m, many);

  assert.equal((await f.request("nativeAction", { sessionId: id, requestId: crypto.randomUUID(), action: "reload", args: {} })).status, "completed");
  const reloaded = await cell("print('RELOAD', KEEP, bash is __prk__.bash, phase is __prk__.phase)");
  assert.match(reloaded, /^RELOAD 41 False False$/m, "a same-process reload keeps variables and does not put the overwritten aliases back");
  assert.doesNotMatch(reloaded, NOTICE);

  const reset = await cell("print('RESET', grep is __prk__.grep, callable(bash), callable(phase), callable(read))", { reset: true });
  assert.match(reset, /^RESET True True True True$/m, reset);
  assert.doesNotMatch(reset, NOTICE, "a restarted kernel has every alias again");
});
