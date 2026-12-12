import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { DEFAULT_LIMITS_OPTIONS } from "../../../src/config/limits/limits-options.ts";
import { loadSubscriptions } from "../../../src/gateway/session-subscriptions/storage/load-subscriptions.ts";
import { saveSubscriptions } from "../../../src/gateway/session-subscriptions/storage/save-subscriptions.ts";

test("subscription store accepts one exact record per pair and atomically replaces the complete table", (t) => {
  const root = mkdtempSync(join(tmpdir(), "prk-subs-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const path = join(root, "session-subscriptions.json");
  const load = () => loadSubscriptions(path, DEFAULT_LIMITS_OPTIONS);
  const entry = { subscriber: "main", target: "worker", events: ["idle", "kernel_exited"], createdAt: 1 };
  assert.deepEqual(load(), []);
  saveSubscriptions(path, [entry]);
  assert.deepEqual(load(), [entry]);
  saveSubscriptions(path, []);
  assert.deepEqual(JSON.parse(readFileSync(path)), []);
  assert.deepEqual(readdirSync(root), ["session-subscriptions.json"]);
  for (const invalid of [null, [entry, entry], [{ ...entry, pause: true }], [{ ...entry, target: "a/b" }],
    [{ ...entry, events: ["idle", "idle"] }], [{ ...entry, events: ["running"] }], [{ ...entry, events: [] }]]) {
    writeFileSync(path, JSON.stringify(invalid));
    assert.throws(load, /Invalid|Duplicate/);
  }
});
