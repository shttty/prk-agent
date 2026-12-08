import assert from "node:assert/strict";
import { test } from "node:test";
import { parseRemoteExtensionPackage } from "../../../src/remote-extensions/packages/parse-package.ts";

test("remote extension package validation rejects control characters and invalid artifact identities", () => {
  const sha256 = "a".repeat(64);
  const pkg = { name: "@example/example", version: "1.2.3", bundle: `remote-ext-bundle-${sha256}`, node: `remote-ext-node-${sha256}`,
    sha256, platform: "x86_64", extensions: ["plugin/index.mjs"] };
  assert.deepEqual(parseRemoteExtensionPackage(pkg), pkg);
  for (const fields of [{ name: "example\x00" }, { version: "1.2.3\n" }, { extensions: ["plugin/\x85index.mjs"] }]) {
    assert.throws(() => parseRemoteExtensionPackage({ ...pkg, ...fields }), /control characters/);
  }
  const uppercase = sha256.toUpperCase();
  assert.throws(() => parseRemoteExtensionPackage({ ...pkg, sha256: uppercase, bundle: `remote-ext-bundle-${uppercase}` }), /immutable hash-based/);
  assert.throws(() => parseRemoteExtensionPackage({ ...pkg, node: `${pkg.node}\n` }), /immutable hash-based/);
  assert.throws(() => parseRemoteExtensionPackage({ ...pkg, extensions: ["../index.mjs"] }), /remain relative/);
});
