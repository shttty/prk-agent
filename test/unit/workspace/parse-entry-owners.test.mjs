import assert from "node:assert/strict";
import test from "node:test";
import { parseEntryOwners } from "../../../src/workspace/target-files/parse-entry-owners.ts";

test("stat records split on NUL only, so any file name survives", () => {
  const output = ["./a\nb\tc", "-rw-r--r--", "rinne", "users", "1769835360", "./sub", "drwx------", "root", "root", "0", "./old", "drwxrwxrwt", "u", "u", "-", ""].join("\0");
  assert.deepEqual([...parseEntryOwners(output)], [
    ["a\nb\tc", { permissions: "rw-r--r--", owner: "rinne", group: "users", created: 1769835360000 }],
    ["sub", { permissions: "rwx------", owner: "root", group: "root" }],
    ["old", { permissions: "rwxrwxrwt", owner: "u", group: "u" }],
  ]);
  assert.deepEqual([...parseEntryOwners("")], []);
  assert.throws(() => parseEntryOwners("./a\0-rw-r--r--\0u\0u\0"), /whole/);
  assert.throws(() => parseEntryOwners("  File: a\0x\0u\0u\0-\0"), /unexpected/);
});
