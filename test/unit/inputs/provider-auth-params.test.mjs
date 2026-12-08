import assert from "node:assert/strict";
import test from "node:test";
import { DEFAULT_LIMITS_OPTIONS } from "../../../src/config/limits/limits-options.ts";
import { validateRequest } from "../../../src/gateway/wire/validate-request.ts";
import { parseProviderAuthRoute } from "../../../src/http/provider-auth-routes/parse-provider-auth-route.ts";

const req = (method, params) => ({ v: 1, id: 1, method, params });

test("providerAuth RPCs accept valid payloads and reject unknown or malformed fields", () => {
  for (const valid of [
    req("providerAuthList", {}),
    req("providerAuthLoginStart", { providerId: "antigravity-acp", type: "oauth" }),
    req("providerAuthLoginStart", { providerId: "llama.cpp", type: "api_key" }),
    req("providerAuthLoginGet", { loginId: "login-123" }),
    req("providerAuthLoginRespond", { loginId: "login-123", promptId: "prompt-1", value: "http://127.0.0.1:4321/?code=abc" }),
    req("providerAuthLoginRespond", { loginId: "login-123", promptId: "prompt-1", value: "" }),
    req("providerAuthLoginCancel", { loginId: "login-123" }),
    req("providerAuthLogout", { providerId: "antigravity-acp" }),
  ]) assert.deepEqual(validateRequest(valid), valid);

  for (const invalid of [
    req("providerAuthList", { extra: 1 }),
    req("providerAuthLoginStart", { providerId: "antigravity-acp", type: "token" }),
    req("providerAuthLoginStart", { providerId: "../bad", type: "oauth" }),
    req("providerAuthLoginStart", { providerId: "antigravity-acp", type: "oauth", extra: true }),
    req("providerAuthLoginGet", {}),
    req("providerAuthLoginGet", { loginId: "bad/id" }),
    req("providerAuthLoginRespond", { loginId: "l1", promptId: "p1", value: "abc\0def" }),
    req("providerAuthLoginRespond", { loginId: "l1", promptId: "p1", value: "x".repeat(16_385) }),
    req("providerAuthLoginRespond", { loginId: "l1", promptId: "p1", value: 123 }),
    req("providerAuthLoginCancel", { loginId: "l1", confirm: true }),
    req("providerAuthLogout", { providerId: "" }),
  ]) assert.throws(() => validateRequest(invalid), { code: "INVALID_REQUEST" });
});

test("parseProviderAuthRoute parses exact paths and rejects nested or invalid segments", () => {
  assert.deepEqual(parseProviderAuthRoute(DEFAULT_LIMITS_OPTIONS, "/api/settings/provider-auth"), { action: "list" });
  assert.deepEqual(parseProviderAuthRoute(DEFAULT_LIMITS_OPTIONS, "/api/settings/provider-auth/login"), { action: "loginStart" });
  assert.deepEqual(parseProviderAuthRoute(DEFAULT_LIMITS_OPTIONS, "/api/settings/provider-auth/logout"), { action: "logout" });
  assert.deepEqual(parseProviderAuthRoute(DEFAULT_LIMITS_OPTIONS, "/api/settings/provider-auth/login/abc-1"), { action: "loginGet", loginId: "abc-1" });
  assert.deepEqual(parseProviderAuthRoute(DEFAULT_LIMITS_OPTIONS, "/api/settings/provider-auth/login/abc-1/respond"), { action: "loginRespond", loginId: "abc-1" });
  assert.deepEqual(parseProviderAuthRoute(DEFAULT_LIMITS_OPTIONS, "/api/settings/provider-auth/login/abc-1/cancel"), { action: "loginCancel", loginId: "abc-1" });
  assert.equal(parseProviderAuthRoute(DEFAULT_LIMITS_OPTIONS, "/api/settings/provider-auth/login/abc-1/other"), undefined);
  assert.equal(parseProviderAuthRoute(DEFAULT_LIMITS_OPTIONS, "/api/settings/provider-auth/login/a/b/c"), undefined);
  assert.throws(() => parseProviderAuthRoute(DEFAULT_LIMITS_OPTIONS, "/api/settings/provider-auth/login/.."), { status: 400 });
});
