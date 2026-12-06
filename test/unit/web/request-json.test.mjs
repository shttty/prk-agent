import assert from "node:assert/strict";
import test from "node:test";
import { postJson } from "../../../web/workbench/store/requests/post-json.ts";
import { requestJson } from "../../../web/workbench/store/requests/request-json.ts";
import { RequestError } from "../../../web/workbench/store/requests/request-error.ts";

globalThis.location = new URL("http://local.invalid/");

test("POST timeout aborts fetch or body reading and surfaces as a network RequestError", async (t) => {
  for (const afterHeaders of [false, true]) {
    const keepAlive = setTimeout(() => {}, 500);
    const fetch = t.mock.method(globalThis, "fetch", (request) => {
      const stalled = new Promise((_, reject) => request.signal.addEventListener("abort", () => reject(request.signal.reason), { once: true }));
      return afterHeaders ? Promise.resolve({ status: 200, text: () => stalled }) : stalled;
    });
    try {
      await assert.rejects(postJson("/send", { message: "hi" }, 5), (error) => error instanceof RequestError && error.status === 0 && error.code === "TIMEOUT");
      assert.equal(fetch.mock.calls[0].arguments[0].signal.aborted, true);
    } finally { clearTimeout(keepAlive); fetch.mock.restore(); }
  }
});

test("JSON requests without a timeout still return parsed JSON", async (t) => {
  t.mock.method(globalThis, "fetch", () => Promise.resolve(Response.json({ accepted: true })));
  assert.deepEqual(await requestJson("/api"), { accepted: true });
});
