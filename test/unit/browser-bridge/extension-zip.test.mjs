import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { join, relative, sep } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { buildExtensionZip } from "../../../src/browser-bridge/extension-archive/build-extension-zip.ts";
import { readExtensionZip } from "../../fixtures/browser/read-extension-zip.mjs";

test("extension ZIP stores the complete MV3 extension under prk-browser-bridge in stable order", async () => {
  const root = fileURLToPath(new URL("../../../browser-extension/", import.meta.url));
  const entries = await readdir(root, { recursive: true, withFileTypes: true });
  const diskFiles = entries.filter((entry) => entry.isFile())
    .map((entry) => relative(root, join(entry.parentPath, entry.name)).split(sep))
    .filter((segments) => !segments.some((segment) => segment.startsWith(".")))
    .map((segments) => segments.join("/"))
    .sort();

  const zip = await buildExtensionZip();
  const files = readExtensionZip(zip);
  assert.deepEqual([...files.keys()], diskFiles.map((path) => `prk-browser-bridge/${path}`));
  for (const path of diskFiles) {
    assert.deepEqual(files.get(`prk-browser-bridge/${path}`), await readFile(join(root, path)), path);
  }
  const manifest = JSON.parse(files.get("prk-browser-bridge/manifest.json").toString("utf8"));
  assert.equal(manifest.manifest_version, 3);
  assert.deepEqual(await buildExtensionZip(), zip);
});
