import assert from "node:assert/strict";
import test from "node:test";
import { turnGrouping } from "../../../web/chat/transcript/turns/turn-grouping.js";
import { projectConversation } from "../../../web/chat/conversation/project-conversation.ts";
import { transcriptVisibility } from "../../../web/chat/transcript/transcript-visibility.ts";

import { estimateMessageHeight } from "../../../web/chat/transcript/estimate-message-height.js";
import { buildTurnRailItems } from "../../../web/chat/transcript/turn-navigator/build-turn-rail-items.ts";
import { stepTouchScrub } from "../../../web/chat/transcript/turn-navigator/step-touch-scrub.ts";
import { computeFisheyeLayout } from "../../../web/chat/transcript/turn-navigator/compute-fisheye-layout.ts";
import { triggerTurnHaptic } from "../../../web/chat/transcript/turn-navigator/trigger-turn-haptic.ts";

const text = (value) => ({ type: "text", text: value });
const tool = (id) => ({ type: "tool-call", toolCallId: id });
const thought = { type: "reasoning", text: "Private plan" };
const group = (groupKey, ...indices) => ({ groupKey, indices });

test("segment folding leaves every non-process part in place", () => {
  const parts = [text("Before"), tool("first"), thought, text("After"), { type: "image" }, thought, tool("second"), text("Finally")];
  assert.deepEqual(turnGrouping(parts), [
    group(undefined, 0), group("steps:first", 1, 2), group(undefined, 3, 4),
    group("steps:second", 5, 6), group(undefined, 7),
  ]);
});

test("unwritten text does not interrupt a segment or add an empty line", () => {
  const parts = [text("Answer before housekeeping"), tool("first"), text(" "), tool("second"), text("")];
  assert.deepEqual(turnGrouping(parts), [group(undefined, 0), group("steps:first", 1, 3)]);
});

test("segmented folds keep thoughts and adjacent calls in order; expanded presets leave thoughts outside", () => {
  const content = [thought, tool("first"), tool("second"), thought, tool("third"), text("Next"), thought];
  assert.deepEqual(turnGrouping(content), [group("steps:first", 0, 1, 2, 3, 4), group(undefined, 5), group(undefined, 6)]);
  for (const expandThinking of [false, true]) {
    const display = transcriptVisibility({ role: "assistant", content }, { expandTools: true, expandThinking });
    assert.deepEqual(turnGrouping(content, "segmented", display), [
      group(undefined, 0), group("tool:first", 1, 2), group(undefined, 3), group("tool:third", 4), group(undefined, 5, 6),
    ]);
  }
});

test("only a successful final SDK reply can fold earlier text, and all its text stays visible", () => {
  const call = { type: "toolCall", id: "work", name: "read", arguments: {} };
  const step = { role: "assistant", stopReason: "toolUse", content: [text("Before"), call, text("After")] };
  const answer = { role: "assistant", stopReason: "stop", content: [text("First"), { type: "thinking", thinking: "Plan" }, text("Last")] };
  const visible = (messages, mode) => {
    const [turn] = projectConversation({ session: { snapshot: { messages }, nativeFeedback: [], streams: new Map(), toolRuns: new Map() } });
    const visibility = transcriptVisibility(turn, { foldInterimText: true });
    const groups = turnGrouping(turn.content, mode, visibility);
    return groups.filter(({ groupKey }) => !groupKey).flatMap(({ indices }) => indices.map((index) => turn.content[index]))
      .filter((part) => part.type === "text").map((part) => part.text);
  };
  for (const mode of ["whole", "segmented"]) {
    assert.deepEqual(visible([step, answer], mode), ["First", "Last"]);
    for (const stopReason of ["error", "aborted", "length", undefined]) {
      assert.deepEqual(visible([step, { ...answer, stopReason }], mode), ["Before", "After", "First", "Last"]);
    }
    assert.deepEqual(visible([step, answer, { ...answer, content: [] }], mode), ["Before", "After", "First", "Last"]);
    assert.deepEqual(visible([step, { ...answer, content: [text("Note"), { ...call, id: "cleanup" }] }], mode), ["Before", "After", "Note"]);
  }
});


test("disabled thinking and buffered text do not leave empty folds while running", () => {
  const content = [thought, text("Buffered ".repeat(30)), tool("work")];
  const display = { showThinking: false, streamOutput: false };
  assert.deepEqual(turnGrouping(content, "segmented", { showThinking: false, showText: false }), [group("steps:work", 2)]);
  assert.deepEqual(turnGrouping(content, "segmented", { showThinking: false, showText: true }), [group(undefined, 1), group("steps:work", 2)]);
  assert.deepEqual(turnGrouping([thought, tool("work")], "segmented", { showThinking: false, showText: true }), [group("steps:work", 1)]);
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

test("computeFisheyeLayout aligns rendered slots with pointer hit-testing and scales smoothly around focus", () => {
  const layout = computeFisheyeLayout(80, 30);
  assert.equal(layout.itemHeight(30), 25);
  assert.equal(layout.barWidth(30), 43);
  assert.equal(layout.barWidth(30) > layout.barWidth(29) && layout.barWidth(29) > layout.barWidth(28), true);
  assert.equal(layout.itemHeight(26), 12);
  assert.equal(layout.itemHeight(34), 12);
  for (let i = 0; i < 80; i++) {
    const top = layout.itemTop(i);
    const height = layout.itemHeight(i);
    assert.equal(layout.hitIndex(top + 0.1), i);
    assert.equal(layout.hitIndex(top + height / 2), i);
    assert.equal(layout.hitIndex(top + height - 0.1), i);
  }
  assert.equal(layout.hitIndex(0), 0);
  assert.equal(layout.hitIndex(layout.totalSize + 50), 79);
  assert.equal(layout.visibleIndexes(0, 360, 6).at(0), 0);
  assert.equal(layout.visibleIndexes(layout.totalSize - 360, 360, 6).at(-1), 79);
});

test("triggerTurnHaptic pulses lightly on steps, firmer on multiples of 10, throttles fast slides, and ignores unsupported envs", () => {
  const calls = [];
  const last = { current: 0 };
  const vibrate = (ms) => { calls.push(ms); return true; };
  assert.equal(triggerTurnHaptic(9, last, { now: 100, vibrate }), 8);
  assert.equal(triggerTurnHaptic(11, last, { now: 115, vibrate }), null, "fast regular step throttled");
  assert.equal(triggerTurnHaptic(10, last, { now: 125, vibrate }), 18, "decade landmark slightly firmer");
  assert.equal(triggerTurnHaptic(12, last, { now: 180, vibrate }), 8);
  assert.deepEqual(calls, [8, 18, 8]);
  assert.equal(triggerTurnHaptic(20, { current: 0 }, { now: 200, vibrate: () => { throw new Error("blocked"); } }), null);
});
