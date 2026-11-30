import assert from "node:assert/strict";
import test from "node:test";
import { validateRequest } from "../../../src/gateway/wire/validate-request.ts";

const request = (params) => ({ v: 1, id: 1, method: "trigger", params });
const payload = { source: "fixture", event: "threshold", message: "trigger body" };

test("trigger requires one explicit route and accepts only the hook parameters", () => {
  for (const route of [{ sessionId: "session" }, { root: true, wake: true }]) {
    const frame = request({ ...payload, ...route });
    assert.deepEqual(validateRequest(frame), frame);
  }
  for (const params of [
    payload, { ...payload, root: false }, { ...payload, root: true, sessionId: "session" },
    { ...payload, sessionId: "../session" }, { root: true, event: "threshold", message: "present" },
    { root: true, source: "fixture", message: "present" },
    { ...payload, root: true, source: " " }, { ...payload, root: true, event: "too\nlong" },
    { ...payload, root: true, message: " " }, { ...payload, root: true, wake: "true" },
    { ...payload, root: true, internalNotification: {} },
  ]) {
    assert.throws(() => validateRequest(request(params)), { code: "INVALID_REQUEST" }, JSON.stringify(params));
  }
});

test("trigger measures its message limit in UTF-8 bytes", () => {
  const message = "测".repeat(5461) + "!";
  const frame = request({ ...payload, root: true, message });
  assert.deepEqual(validateRequest(frame), frame);
  assert.throws(() => validateRequest(request({ ...frame.params, message: message + "!" })), /16 KiB/);
});
