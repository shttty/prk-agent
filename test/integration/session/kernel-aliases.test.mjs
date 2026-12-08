import assert from "node:assert/strict";
import { test } from "node:test";
import { gatewayFixture, text } from "../../fixtures/gateway/assemble-gateway.mjs";

const NOTICE = /^\[PRK\] /m;

test("preinstalled functions live in __prk__; a shadowed global is announced once and never silently restored", async (t) => {
  const f = await gatewayFixture(t);
  await f.stageArtifacts();
  const id = await f.create();
  const cell = async (code, extra = {}) => {
    const receipt = await f.send(id, `TOOL ${JSON.stringify({ name: "kernel_code", args: { code, ...extra } })}`);
    assert.equal((await f.complete(id, receipt)).status, "completed");
    return text(f.state(id).messages.findLast((message) => message.role === "toolResult"));
  };

  const intact = await cell(`import sys
names = ["read", "write", "edit", "sub", "grep", "find", "bash", "phase", "tool", "library_sync", "tool_bin", "disk_usage", "gateway"]
print("MODULE", sys.modules["__prk__"] is __prk__, all(globals()[name] is getattr(__prk__, name) for name in names))
from __prk__ import read as again
print("IMPORT", again is read)`);
  assert.match(intact, /^MODULE True True$/m, intact);
  assert.match(intact, /^IMPORT True$/m, intact);
  assert.doesNotMatch(intact, NOTICE, "an untouched namespace gets no notice");

  const shadowed = await cell("import pathlib as find\nprint('MODULE_FIND', hasattr(find, 'Path'))");
  assert.match(shadowed, /^MODULE_FIND True$/m, shadowed);
  assert.match(shadowed, /^\[PRK\] `find` was overwritten or deleted; the preinstalled function is still `__prk__\.find\(\.\.\.\)`\.$/m, shadowed);
  assert(shadowed.lastIndexOf("[PRK]") > shadowed.indexOf("MODULE_FIND"), "the notice closes the cell's output");

  const usable = await cell("print('KEYS', sorted(__prk__.find('*', '.')))");
  assert.match(usable, /^KEYS \['entries', 'limit_reached', 'output_limited', 'truncated'\]$/m, usable);
  assert.doesNotMatch(usable, NOTICE, "the same overwrite is announced once");

  const restored = await cell("from __prk__ import find\nprint('BACK', find is __prk__.find)");
  assert.match(restored, /^BACK True$/m);
  assert.doesNotMatch(restored, NOTICE);
  assert.match(await cell("import pathlib as find"), NOTICE, "a new overwrite is announced again");

  const deleted = await cell("import os\nPATH = os.path.join(os.getcwd(), 'a.txt')\n__prk__.write(PATH, 'alpha\\n')\ndel read");
  assert.match(deleted, /`read` was overwritten or deleted/, deleted);
  assert.match(await cell("print('LINE', __prk__.read(PATH)['text'].rstrip('\\n'))"), /^LINE alpha$/m);
  assert.doesNotMatch(await cell("from __prk__ import read\nprint('READ', read is __prk__.read)"), NOTICE);

  const shadowedSub = await cell("from re import sub");
  assert.match(shadowedSub, /`sub` was overwritten or deleted; the preinstalled function is still `__prk__\.sub\(\.\.\.\)`/, shadowedSub);
  assert.doesNotMatch(await cell("from __prk__ import sub\nassert sub is __prk__.sub"), NOTICE);

  const many = await cell("bash = 1\nphase = 2");
  assert.match(many, /^\[PRK\] `bash`, `phase` were overwritten or deleted; the preinstalled functions are still `__prk__\.<name>\(\.\.\.\)`\.$/m, many);

  await cell("KEEP = 41");
  assert.equal((await f.request("nativeAction", { sessionId: id, requestId: crypto.randomUUID(), action: "reload", args: {} })).status, "completed");
  const reloaded = await cell("print('RELOAD', KEEP, bash is __prk__.bash, phase is __prk__.phase)");
  assert.match(reloaded, /^RELOAD 41 False False$/m, "a same-process reload keeps variables and does not put the overwritten aliases back");
  assert.doesNotMatch(reloaded, NOTICE);

  const reset = await cell("print('RESET', find is __prk__.find, callable(bash), callable(phase), callable(read))", { reset: true });
  assert.match(reset, /^RESET True True True True$/m, reset);
  assert.doesNotMatch(reset, NOTICE, "a restarted kernel has every alias again");
});
