import assert from "node:assert/strict";
import { test } from "node:test";
import { parseKernelToolCatalog } from "../../../src/codemode/module-catalog/parse-catalog.ts";
import { STATIC_KERNEL_HELPERS } from "../../../src/codemode/module-catalog/cold-catalog.ts";
import { renderKernel } from "../../../src/plugins/kernel/prompt/kernel/render.ts";
import { renderStubs } from "../../../src/plugins/kernel/prompt/kernel/render-stubs.ts";

const point = "class Point(TypedDict):\n    x: int";
const fn = (name, types = {}) => ({ name, signature: "()", description: "", available: true, stub: `def ${name}() -> None: ...`, types });
const input = (over = {}) => ({ helpers: STATIC_KERNEL_HELPERS, toolLibrary: true, autoTools: true, asyncExecution: true, cellTools: true, language: "python",
  kernelCapabilities: () => true, binaryPrompt: () => undefined, ...over });

test("stubs list TypedDicts then defs, each sorted by name, whatever order the kernel reported them in", () => {
  const helpers = [fn("zeta", { Point: point }), fn("alpha", { Zone: "class Zone(TypedDict):\n    y: int", Point: point }), fn("mid")];
  const expected = ["```python", point, "class Zone(TypedDict):\n    y: int", "def alpha() -> None: ...", "def mid() -> None: ...", "def zeta() -> None: ...", "```"].join("\n");
  assert.equal(renderStubs(helpers), expected);
  assert.equal(renderStubs([...helpers].reverse()), expected);
  assert.equal(renderStubs(helpers), renderStubs(helpers.map((helper) => ({ ...helper, types: { ...helper.types } }))));
});

test("a switched-off function takes its stub, and the types only it used, out of the prompt", () => {
  const all = renderKernel(input());
  const withoutEdit = renderKernel(input({ kernelCapabilities: (name) => name !== "edit" }));
  assert.match(all, /^def edit\(\n    path: str \| dict\[str, list\[tuple\[str, str\]\]\],$/m);
  assert.match(all, /N#hhh\.\.M#hhh replace \(empty text deletes\); before:N#hhh or after:N#hhh insert/);
  assert.doesNotMatch(all, /class (InsertEdit|ReplaceEdit)\b/);
  assert.doesNotMatch(withoutEdit, /def edit\(|class (EditResult|EditBatchResult|InsertEdit|ReplaceEdit)\b/);
  // sub() shares DiffLine, so it leaves only when both are off.
  assert.doesNotMatch(renderKernel(input({ kernelCapabilities: (name) => name !== "edit" && name !== "sub" })), /class DiffLine\b/);
  assert.match(withoutEdit, /^def write\(\n    path: str \| dict\[str, str\],$/m);
  assert.match(withoutEdit, /write\(\{path: content, \.\.\.\}\)/);
  assert.match(withoutEdit, /Use the file helpers, not bash, for file reads, writes or searches/);
  assert.match(withoutEdit, /^class ReadLine\(/m);
  assert.doesNotMatch(renderKernel(input({ kernelCapabilities: () => false })), /```python|Target files:/);
});

test("the global constraints sit before the stubs and name the reserved package", () => {
  const section = renderKernel(input());
  assert.match(section, /^Target files: use the helpers below from the session cwd\..*`__prk__\.<name>` to recover a shadowed helper\.$/m);
  assert.match(section, /NEVER bypass[^\n]*Use pkill\(\) instead of shell pkill or killall\./);
  assert.doesNotMatch(renderKernel(input({ kernelCapabilities: (name) => name !== "pkill" })), /shell pkill|def pkill/);
  const stubs = section.indexOf("```python");
  for (const hint of ["Target files:", "NEVER bypass them", "read/write/edit/sub/grep/find", "follow read()'s next_offset through EOF", "gateway.search(query)", "Call gateway.describe(name)"]) {
    const at = section.indexOf(hint);
    assert(at >= 0 && at < stubs, hint);
  }
  const native = renderKernel(input({ kernelCapabilities: (name) => !STATIC_KERNEL_HELPERS.some((helper) => helper.name === name && helper.module === "files") }));
  assert.match(native, /^def bash\(/m);
  assert.match(native, /^def find\(/m);
  assert.match(native, /Use pkill\(\) instead of shell pkill or killall\./);
  assert.doesNotMatch(native, /NEVER bypass|offered helpers:|If a Gateway tool is missing/);
  assert.doesNotMatch(renderKernel(input({ language: "bun" })), /NEVER bypass|If a Gateway tool is missing|def bash/);
});

test("the tool-library hint and the CLI line follow the functions they are about", () => {
  assert.match(renderKernel(input()), /Save only reusable, deterministic, synchronous functions/);
  assert.doesNotMatch(renderKernel(input({ autoTools: false })), /Save only reusable/);
  assert.doesNotMatch(renderKernel(input({ kernelCapabilities: (name) => name !== "tool" })), /Save only reusable/);
  assert.match(renderKernel(input({ binaryPrompt: () => "CLI line" })), /^CLI line$/m);
  assert.doesNotMatch(renderKernel(input({ binaryPrompt: () => "CLI line", kernelCapabilities: (name) => name !== "tool_bin" })), /CLI line/);
});

test("every cold entry carries a stub, and a catalog report without one is refused", () => {
  assert(STATIC_KERNEL_HELPERS.length > 0 && STATIC_KERNEL_HELPERS.every((helper) => helper.stub?.startsWith(`def ${helper.name}(`)));
  const { stub, ...bare } = fn("x");
  assert.throws(() => parseKernelToolCatalog([bare]), /Invalid kernel tool catalog report/);
  assert.throws(() => parseKernelToolCatalog([{ ...fn("x"), types: { Point: 1 } }]), /Invalid kernel tool catalog report/);
  assert.equal(parseKernelToolCatalog([{ ...bare, moduleOnly: true }]).length, 1);
});
