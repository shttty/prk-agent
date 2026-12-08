import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { readManifest } from "../../../src/artifacts/store/read-artifact-manifest.ts";
import { answerBinRequest } from "../../../src/codemode/binary-delivery/answer-bin-request.ts";

test("artifact manifest rejects malformed digests and measured glibc versions before use", (t) => {
  const directory = mkdtempSync(join(tmpdir(), "prk-artifact-metadata-"));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const entry = { sha256: "a".repeat(64), size: 12, addedAt: "2026-01-01T00:00:00.000Z", minGlibc: "2.31" };
  const manifest = { tools: { python: { current: "3.12", versions: { "3.12": { platforms: { x86_64: entry } } } } } };
  const file = join(directory, "manifest.json");
  writeFileSync(file, JSON.stringify(manifest));
  assert.deepEqual(readManifest(directory), manifest);
  manifest.tools.python.versions["3.12"].platforms.x86_64 = { ...entry, sha256: "A".repeat(64) };
  writeFileSync(file, JSON.stringify(manifest));
  assert.throws(() => readManifest(directory), /Invalid artifact manifest/);
  manifest.tools.python.versions["3.12"].platforms.x86_64 = { ...entry, minGlibc: "glibc 2.31" };
  writeFileSync(file, JSON.stringify(manifest));
  assert.throws(() => readManifest(directory), /Invalid artifact manifest/);
});

test("tool_bin rejects invalid artifact names before lookup", async () => {
  const request = { system: "Linux", machine: "x86_64" };
  for (const name of ["", "../rg", "rg\n", "a".repeat(129)]) {
    await assert.rejects(answerBinRequest(".", { ...request, name }), /Invalid or unconfigured tool_bin request/);
  }
});
