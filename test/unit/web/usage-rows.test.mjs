import assert from "node:assert/strict";
import test from "node:test";
import { usageRows } from "../../../web/chat/session-usage/usage-rows.js";

const hitRate = (tokens) => usageRows({ tokens }, null).find(([metric]) => metric === "cache-hit-rate")?.[2];

test("cache hit rate counts cache reads against every prompt token", () => {
  assert.equal(hitRate({ total: 1100, input: 100, output: 100, cacheRead: 800, cacheWrite: 100 }), "80.0%");
});

test("cache hit rate is left out when the prompt is empty or a count is missing", () => {
  assert.equal(hitRate({ total: 0, input: 0, output: 0, cacheRead: 0, cacheWrite: 0 }), undefined);
  assert.equal(hitRate({ total: 900, input: 100, output: 0, cacheRead: 800 }), undefined);
});
