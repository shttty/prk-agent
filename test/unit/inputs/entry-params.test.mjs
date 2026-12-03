import assert from "node:assert/strict";
import test from "node:test";
import { validateRequest } from "../../../src/gateway/wire/validate-request.ts";

const request = (method, params) => ({ v: 1, id: 1, method, params });

test("entry RPCs require a stable kind-prefixed ID and reject unknown fields", () => {
  const entryId = "qq:Qq_12-1";
  for (const valid of [
    request("entry_check_in", { entryId, kind: "qq" }),
    request("entry_check_in", { entryId, kind: "qq", label: "主 QQ" }),
    request("entry_bind", { entryId, sessionId: "my-session" }),
    request("entry_bind", { entryId, sessionId: null }),
    request("entry_rename", { entryId, label: "QQ" }),
    request("entry_list", {}),
  ]) assert.deepEqual(validateRequest(valid), valid);
  for (const invalid of [
    request("entry_check_in", { entryId, kind: "wechat" }),
    request("entry_check_in", { entryId, kind: "qq", sessionId: null }),
    request("entry_check_in", { entryId: "qq:no/slash", kind: "qq" }),
    request("entry_check_in", { entryId: "qq:a\n", kind: "qq" }),
    request("entry_check_in", { entryId: `qq:${"x".repeat(126)}`, kind: "qq" }),
    request("entry_bind", { entryId }),
    request("entry_bind", { entryId, sessionId: [] }),
    request("entry_bind", { entryId, sessionId: "../other" }),
    request("entry_rename", { entryId, label: "\nQQ" }),
    request("entry_rename", { entryId, label: " " }),
    request("entry_rename", { entryId, label: "鸭".repeat(201) }),
    request("entry_list", { entryId }),
  ]) assert.throws(() => validateRequest(invalid), { code: "INVALID_REQUEST" });
});
