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

  const options = { rowTarget: "local", rowSessionId: "s1", attachedReferences: [] };
  const state1 = referenceState({ composerText: "check @~", candidates: [], popupDismissed: false });
  const directory = selectReference({ ...options, referenceBase: state1.referenceBase },
    { type: "target-file", source: "session-target", target: "local", sessionId: "s1", path: "/home/u/workspace", name: "workspace", navigable: true, selectable: false });
  assert.equal(directory, "@~/workspace/");
  const state2 = referenceState({ composerText: `check ${directory}`, candidates: [], popupDismissed: false });
  assert.equal(state2.referenceQuery, "~/workspace/");
  assert.equal(state2.referenceBase, "~/workspace/");
  const file = selectReference({ ...options, referenceBase: state2.referenceBase },
    { type: "target-file", source: "session-target", target: "local", sessionId: "s1", path: "/home/u/workspace/note.txt", name: "note.txt", navigable: false, selectable: true });
  assert.deepEqual(file, { type: "target-file", source: "session-target", target: "local", sessionId: "s1", path: "/home/u/workspace/note.txt", name: "~/workspace/note.txt" });
});
