import assert from "node:assert/strict";
import test from "node:test";
import { SessionManager } from "@earendil-works/pi-coding-agent";
import { planShakeEdits } from "../../../src/sessions/native-interaction/history/shake/plan-edits.ts";

const oldBlock = (word) => `~~~sh\n${word.repeat(800)}\n~~~`;

test("shake plans only on Pi's kept range and leaves existing context edits alone", () => {
  const manager = SessionManager.inMemory();
  let timestamp = 0;
  const user = (content) => manager.appendMessage({ role: "user", content, timestamp: ++timestamp });
  const old = user(oldBlock("compacted"));
  const kept = user(oldBlock("retained"));
  manager.appendCompaction("An old summary.", kept, 10_000);
  const edited = user(oldBlock("edited elsewhere"));
  manager.appendContextEdit(edited, { content: oldBlock("external replacement") });
  const recent = user(oldBlock("recent"));
  const plan = (keep) => planShakeEdits(manager, { mode: "text", keep, block: 400 });
  assert.deepEqual(plan(100).map(({ targetId }) => targetId), [kept]);
  assert.deepEqual(plan(0).map(({ targetId }) => targetId), [kept, recent]);
  assert.equal(manager.getEntry(old).message.content, oldBlock("compacted"));
});

test("shake replaces complete top-level spans, not nested or unmatched fences", () => {
  const manager = SessionManager.inMemory();
  const nested = `- list item\n  ~~~text\n  ${"nested ".repeat(160)}\n  ~~~`;
  const xml = `<root x=">">\r\n<child>\r\n${"large ".repeat(180)}\r\n</child>\r\n</root>`;
  const top = `\x60\x60\x60\x60text\n${"top ".repeat(180)}\n\x60\x60\x60\n${"top ".repeat(180)}\n\x60\x60\x60\x60`;
  const unmatched = "~~~text\n" + "unfinished ".repeat(200);
  const targetId = manager.appendMessage({ role: "user", content: `${nested}\n${xml}\n${top}\n${unmatched}`, timestamp: 1 });
  const [edit] = planShakeEdits(manager, { mode: "text", keep: 0, block: 200 });
  assert.equal(edit.targetId, targetId);
  assert(edit.replacement.content.includes(nested));
  assert(edit.replacement.content.includes(unmatched));
  assert.match(edit.replacement.content, /\[XML block omitted /);
  assert.match(edit.replacement.content, /\[code block omitted /);
  assert(!edit.replacement.content.includes("large large"));
  assert(!edit.replacement.content.includes("top top"));
});
