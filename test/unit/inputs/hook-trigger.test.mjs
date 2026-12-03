import assert from "node:assert/strict";
import test from "node:test";
import { validateRequest } from "../../../src/gateway/wire/validate-request.ts";

const request = (params) => ({ v: 1, id: 1, method: "trigger", params });
const payload = { sessionId: "session", source: "fixture", event: "threshold", message: "trigger body" };

test("trigger requires one explicit route and accepts only the hook parameters", () => {
  for (const route of [{}, { wake: true }]) {
    const frame = request({ ...payload, ...route });
    assert.deepEqual(validateRequest(frame), frame);
  }
  for (const params of [
    { ...payload, sessionId: undefined }, { ...payload, root: true },
    { ...payload, sessionId: "../session" }, { sessionId: "session", event: "threshold", message: "present" },
    { sessionId: "session", source: "fixture", message: "present" },
    { ...payload, source: " " }, { ...payload, event: "too\nlong" },
    { ...payload, message: " " }, { ...payload, wake: "true" },
    { ...payload, internalNotification: {} },
  ]) {
    assert.throws(() => validateRequest(request(params)), { code: "INVALID_REQUEST" }, JSON.stringify(params));
  }
});

test("trigger measures its message limit in UTF-8 bytes", () => {
  const message = "测".repeat(5461) + "!";
  const frame = request({ ...payload, message });
  assert.deepEqual(validateRequest(frame), frame);
  assert.throws(() => validateRequest(request({ ...frame.params, message: message + "!" })), /16 KiB/);
});
