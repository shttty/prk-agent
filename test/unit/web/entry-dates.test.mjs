import assert from "node:assert/strict";
import test from "node:test";
import { shortDate } from "../../../web/workspace/file-tree/short-date.ts";
import { fullDate } from "../../../web/workspace/file-tree/full-date.ts";

test("file list dates shorten by distance from today, tooltips keep the minute", () => {
  const now = new Date(2026, 11, 2, 22, 40);
  assert.equal(shortDate(new Date(2026, 11, 2, 3, 26).getTime(), now), "今天 03:26");
  assert.equal(shortDate(new Date(2026, 0, 31, 9, 5).getTime(), now), "01-31");
  assert.equal(shortDate(new Date(2025, 11, 2, 22, 40).getTime(), now), "2025-12-02");
  assert.equal(fullDate(new Date(2026, 10, 19, 0, 21, 59).getTime()), "2026-11-19 00:21");
});
