import assert from "node:assert/strict";
import { test } from "node:test";
import { parseRunnerEvent } from "../../../src/kernel/protocol/parse-runner-event.ts";

test("runner ready events retain the runtime version grammar", () => {
  const ready = { kind: "ready", generation: "gen", cellId: null, language: "python", pid: 1, pgid: 1, scoped: false };
  for (const version of ["3.12.13", "3.13.0rc2+", "3.12.13+local_2"]) {
    assert.equal(parseRunnerEvent({ ...ready, version }).version, version);
  }
  for (const version of ["", "v3.12.13", "3.12", "3.12.13\n"]) {
    assert.throws(() => parseRunnerEvent({ ...ready, version }), /Invalid kernel event/);
  }
});

test("runner rejections accept multiline reasons and limit UTF-16 units", () => {
  const frame = { kind: "rejected", generation: "gen", cellId: "cell", re: 1, code: "BUSY" };
  const reason = "😀".repeat(1023) + "\r\n";
  assert.deepEqual(parseRunnerEvent(frame), frame);
  assert.equal(parseRunnerEvent({ ...frame, reason }).reason, reason);
  assert.throws(() => parseRunnerEvent({ ...frame, reason: reason + "!" }), /Invalid kernel event/);
});
