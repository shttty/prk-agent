import assert from "node:assert/strict";
import { test } from "node:test";
import { parseTodoWidget } from "../../../web/chat/extension-ui/widgets/todo/parse-todo-widget.ts";
import { barStatuses } from "../../../web/chat/extension-ui/widgets/todo/bar-statuses.ts";

test("parseTodoWidget parses completed history and finished phases without folding", () => {
  const parsed = parseTodoWidget([
    "Todo 5/6",
    "I. 调研  2/2",
    "  ✓ 读代码",
    "  ✓ 写结论",
    "II. 实现  3/4",
    "  ✓ 步骤 1",
    "  ✓ 步骤 2",
    "  ✕ 步骤 3",
    "  ▸ 步骤 4  · worker-a",
  ]);
  assert.ok(parsed);
  assert.equal(parsed.done, 5);
  assert.equal(parsed.total, 6);
  assert.equal(parsed.phases.length, 2);
  assert.equal(parsed.phases[0].tasks.length, 2);
  assert.equal(parsed.phases[1].tasks.length, 4);
  assert.equal(parsed.phases[1].active, true);
  assert.deepEqual(barStatuses(parsed), ["completed", "completed", "completed", "completed", "cancelled", "in_progress"]);
});

test("parseTodoWidget rejects folded summary lines and header-only non-empty phases", () => {
  assert.equal(parseTodoWidget(["Todo 3/4", "✓ 3 completed", "○ Pending"]), null);
  assert.equal(parseTodoWidget(["Todo 2/2", "I. Done  2/2"]), null);
  assert.ok(parseTodoWidget(["Todo 0/0", "I. Empty  0/0"]));
});
