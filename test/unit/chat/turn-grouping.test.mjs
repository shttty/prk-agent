import assert from "node:assert/strict";
import test from "node:test";
import { turnGrouping } from "../../../web/chat/transcript/turns/turn-grouping.js";

import { estimateMessageHeight } from "../../../web/chat/transcript/estimate-message-height.js";
import { buildTurnRailItems } from "../../../web/chat/transcript/turn-navigator/build-turn-rail-items.ts";
import { stepTouchScrub } from "../../../web/chat/transcript/turn-navigator/step-touch-scrub.ts";

const text = (value) => ({ type: "text", text: value });
const tool = (id) => ({ type: "tool-call", toolCallId: id });
const thought = { type: "reasoning", text: "Private plan" };
const group = (groupKey, ...indices) => ({ groupKey, indices });

test("segment folding leaves every non-process part in place", () => {
  const parts = [text("Before"), tool("first"), thought, text("After"), { type: "image" }, thought, tool("second"), text("Finally")];
  assert.deepEqual(turnGrouping(parts, true), [
    group(undefined, 0), group("tool:first", 1, 2), group(undefined, 3, 4),
    group("reasoning:5", 5, 6), group(undefined, 7),
  ]);
});

test("unwritten text does not interrupt a segment or add an empty line", () => {
  const parts = [text("Answer before housekeeping"), tool("first"), text(" "), tool("second"), text("")];
  assert.deepEqual(turnGrouping(parts, true), [group(undefined, 0), group("tool:first", 1, 3)]);
});

test("a running thought keeps the same group identity when a tool appends", () => {
  assert.deepEqual(turnGrouping([text("Working"), thought], false), [group(undefined, 0), group("reasoning:1", 1)]);
  assert.deepEqual(turnGrouping([text("Working"), thought, tool("next"), text("")], false), [group(undefined, 0), group("reasoning:1", 1, 2)]);
});

test("whole process folding keeps earlier text inside and preserves the housekeeping exception", () => {
  const parts = [text("Before"), thought, text("Answer"), tool("housekeeping"), text("")];
  assert.deepEqual(turnGrouping(parts, true, "whole"), [group("process", 0, 1, 3), group(undefined, 2, 4)]);
  assert.deepEqual(turnGrouping(parts, false, "whole"), [group("process", 0, 1, 2, 3), group(undefined, 4)]);
  assert.deepEqual(turnGrouping([...parts, text("Final answer")], true, "whole"), [group("process", 0, 1, 2, 3), group(undefined, 4, 5)]);
});


test("disabled thinking and buffered text do not leave empty folds while running", () => {
  const content = [thought, text("Buffered ".repeat(30)), tool("work")];
  const display = { showThinking: false, streamOutput: false };
  assert.deepEqual(turnGrouping(content, false, "segmented", { showThinking: false, showText: false }), [group("tool:work", 2)]);
  assert.deepEqual(turnGrouping(content, true, "segmented", { showThinking: false, showText: true }), [group(undefined, 1), group("tool:work", 2)]);
  assert.deepEqual(turnGrouping([thought, tool("work")], true, "segmented", { showThinking: false, showText: true }), [group("reasoning:0", 0, 1)]);
  const message = { role: "assistant", content };
  const live = estimateMessageHeight({ ...message, status: { type: "running" } }, 720, display);
  const settled = estimateMessageHeight({ ...message, status: { type: "complete" } }, 720, display);
  assert(live < settled, `buffered text must not be counted before completion: ${live} vs ${settled}`);
});

test("buildTurnRailItems merges unloaded outline entries with loaded turns and trailing live turns", () => {
  const items = buildTurnRailItems({
    historyBefore: "e2",
    turnOutline: {
      historyThrough: "a2",
      turns: [
        { turn: 1, entryId: "e1", prompt: "earlier prompt", response: "earlier reply" },
        { turn: 2, entryId: "e2", prompt: "loaded prompt", response: "loaded reply" },
      ],
    },
    messageEntryIds: ["e2", "a2"],
    messages: [
      { role: "user", content: "loaded   prompt" },
      { role: "assistant", content: [{ type: "text", text: "loaded reply" }] },
      { role: "user", content: "live turn" },
    ],
  });
  assert.deepEqual(items.map(({ turn, entryId, loaded, prompt, response }) => ({ turn, entryId, loaded, prompt, response })), [
    { turn: 1, entryId: "e1", loaded: false, prompt: "earlier prompt", response: "earlier reply" },
    { turn: 2, entryId: "e2", loaded: true, prompt: "loaded prompt", response: "loaded reply" },
    { turn: 3, entryId: null, loaded: true, prompt: "live turn", response: "" },
  ]);
});

test("stepTouchScrub previews continuously across long sessions, commits once on release, and cancels cleanly", () => {
  const bounds = { top: 100, height: 300 };
  const idle = { phase: "idle", pointerId: null, startX: 0, startY: 0, lastY: 0, targetIndex: null, ratio: 0 };

  let step = stepTouchScrub(idle, { type: "down", pointerId: 1, clientX: 372, clientY: 250 });
  assert.equal(step.state.phase, "arming");
  step = stepTouchScrub(step.state, { type: "hold", pointerId: 1, bounds, count: 120, inset: 6 });
  assert.equal(step.state.phase, "scrubbing");
  assert.equal(step.capture, true);
  assert.equal(step.commitIndex, undefined);

  step = stepTouchScrub(step.state, { type: "move", pointerId: 1, clientX: 368, clientY: 100, bounds, count: 120, inset: 6 });
  assert.equal(step.state.targetIndex, 0, "top edge reaches earliest turn");
  step = stepTouchScrub(step.state, { type: "move", pointerId: 1, clientX: 368, clientY: 400, bounds, count: 120, inset: 6 });
  assert.equal(step.state.targetIndex, 119, "bottom edge reaches latest turn");
  step = stepTouchScrub(step.state, { type: "up", pointerId: 1 });
  assert.equal(step.commitIndex, 119);
  assert.equal(step.state.phase, "idle");

  // Left swipe cancels and release does not commit.
  let cancelled = stepTouchScrub(idle, { type: "down", pointerId: 2, clientX: 372, clientY: 250 });
  cancelled = stepTouchScrub(cancelled.state, { type: "hold", pointerId: 2, bounds, count: 50, inset: 6 });
  cancelled = stepTouchScrub(cancelled.state, { type: "move", pointerId: 2, clientX: 320, clientY: 250, bounds, count: 50, inset: 6 });
  assert.equal(cancelled.state.phase, "cancelled");
  assert.equal(stepTouchScrub(cancelled.state, { type: "up", pointerId: 2 }).commitIndex, undefined);

  // pointercancel and session reset never commit.
  let aborted = stepTouchScrub(idle, { type: "down", pointerId: 3, clientX: 372, clientY: 200 });
  aborted = stepTouchScrub(aborted.state, { type: "hold", pointerId: 3, bounds, count: 50, inset: 6 });
  assert.equal(stepTouchScrub(aborted.state, { type: "cancel", pointerId: 3 }).commitIndex, undefined);
  assert.equal(stepTouchScrub(aborted.state, { type: "reset" }).commitIndex, undefined);

  // Quick vertical drag before hold passes scroll delta through without scrubbing or committing.
  let scroll = stepTouchScrub(idle, { type: "down", pointerId: 4, clientX: 372, clientY: 250 });
  scroll = stepTouchScrub(scroll.state, { type: "move", pointerId: 4, clientX: 370, clientY: 230, bounds, count: 50, inset: 6 });
  assert.equal(scroll.state.phase, "passthrough");
  assert.equal(scroll.scrollDeltaY, -20);
  assert.equal(stepTouchScrub(scroll.state, { type: "up", pointerId: 4 }).commitIndex, undefined);

  // Quick horizontal swipe before hold yields to system edge gestures without scrubbing.
  let edge = stepTouchScrub(idle, { type: "down", pointerId: 5, clientX: 382, clientY: 250 });
  edge = stepTouchScrub(edge.state, { type: "move", pointerId: 5, clientX: 368, clientY: 251, bounds, count: 50, inset: 6 });
  assert.equal(edge.state.phase, "cancelled");
  assert.equal(stepTouchScrub(edge.state, { type: "up", pointerId: 5 }).commitIndex, undefined);
});
