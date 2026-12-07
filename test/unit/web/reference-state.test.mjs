import assert from "node:assert/strict";
import test from "node:test";
import { referenceState } from "../../../web/chat/composer/reference-state.ts";
import { selectReference } from "../../../web/chat/composer/select-reference.ts";

test("referenceState and selectReference handle @~, @~/, and @~/sub/foo naturally", () => {
  assert.equal(referenceState({ composerText: "@", candidates: [], popupDismissed: false }).referenceBase, "");
  assert.equal(referenceState({ composerText: "@~", candidates: [], popupDismissed: false }).referenceBase, "~/");
  assert.equal(referenceState({ composerText: "@~/", candidates: [], popupDismissed: false }).referenceBase, "~/");
  assert.equal(referenceState({ composerText: "@~/sub/fo", candidates: [], popupDismissed: false }).referenceBase, "~/sub/");
  assert.equal(referenceState({ composerText: "@~foo", candidates: [], popupDismissed: false }).referenceBase, "");

  let text = "check @~";
  let dismissed = true;
  let stored = [];
  const actions = { setReferences: (next) => { stored = next; } };
  const state1 = referenceState({ composerText: text, candidates: [], popupDismissed: false });
  selectReference({
    referenceBase: state1.referenceBase,
    composerText: text,
    setComposerText: (next) => { text = next; },
    setPopupDismissed: (next) => { dismissed = typeof next === "function" ? next(dismissed) : next; },
    rowTarget: "local",
    rowSessionId: "s1",
    snapshotSessionId: "s1",
    attachedReferences: stored,
    actions,
  }, { type: "target-file", source: "session-target", target: "local", sessionId: "s1", path: "/home/u/workspace", name: "workspace", navigable: true, selectable: false });
  assert.equal(text, "check @~/workspace/");
  assert.equal(dismissed, false);
  assert.deepEqual(stored, []);

  const state2 = referenceState({ composerText: text, candidates: [], popupDismissed: false });
  assert.equal(state2.referenceQuery, "~/workspace/");
  assert.equal(state2.referenceBase, "~/workspace/");
  selectReference({
    referenceBase: state2.referenceBase,
    composerText: text,
    setComposerText: (next) => { text = next; },
    setPopupDismissed: (next) => { dismissed = typeof next === "function" ? next(dismissed) : next; },
    rowTarget: "local",
    rowSessionId: "s1",
    snapshotSessionId: "s1",
    attachedReferences: stored,
    actions,
  }, { type: "target-file", source: "session-target", target: "local", sessionId: "s1", path: "/home/u/workspace/note.txt", name: "note.txt", navigable: false, selectable: true });
  assert.equal(text, "check @~/workspace/note.txt ");
  assert.deepEqual(stored, [{ type: "target-file", source: "session-target", target: "local", sessionId: "s1", path: "/home/u/workspace/note.txt", name: "~/workspace/note.txt" }]);
});
