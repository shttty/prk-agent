import assert from "node:assert/strict";
import test from "node:test";
import { SessionManager } from "@earendil-works/pi-coding-agent";
import { fauxAssistantMessage } from "@earendil-works/pi-ai";
import { applyPeerRoster } from "../../../src/plugins/sessions/roster/apply-peer-roster.ts";

const alpha = { sessionId: "a", label: "Alpha", state: "idle", role: "task" };
const beta = { sessionId: "b", label: "Beta", state: "sleeping", role: "small" };

function transcript() {
  const manager = SessionManager.inMemory();
  const context = { sessionManager: manager };
  const pi = { appendEntry: (customType, data) => manager.appendCustomEntry(customType, data) };
  const user = (content) => manager.appendMessage({ role: "user", timestamp: ++timestamp, content });
  const assistant = () => manager.appendMessage(fauxAssistantMessage("Reply."));
  const records = () => manager.getBranch().filter(({ type, customType }) => type === "custom" && customType === "gateway-peer-roster").map(({ data }) => data);
  const project = () => {
    const messages = manager.buildSessionContext().messages;
    return applyPeerRoster({ type: "context", messages }, context, pi, () => { reads++; return peers; })?.messages ?? messages;
  };
  let timestamp = 0, reads = 0, peers = [];
  return { manager, user, assistant, project, records, peers: (rows) => { peers = rows; }, reads: () => reads };
}

test("roster entries are append-only on new user messages, ignoring order, state and role changes", () => {
  const f = transcript();
  const original = f.user("No peers");
  assert.equal(f.project().at(-1).content, "No peers");
  assert.deepEqual(f.records(), []);
  f.assistant();
  f.peers([beta, alpha]);
  assert.equal(f.reads(), 1);
  assert.equal(f.project().at(-1).role, "assistant");
  assert.equal(f.reads(), 1, "no lookup on an assistant/tool continuation");
  const image = { type: "image", mimeType: "image/png", data: "AA==" };
  const rich = [{ type: "text", text: "With peers" }, image];
  const firstAnchor = f.user(rich);
  const first = f.project();
  const [record] = f.records();
  assert.equal(record.anchorTimestamp, f.manager.getEntry(firstAnchor).message.timestamp);
  assert.equal(record.fingerprint, '[["a","Alpha"],["b","Beta"]]');
  assert.match(record.text, /Peer Roster/);
  assert.deepEqual(JSON.parse(record.text.trim().split("\n").at(-1)), [alpha, beta]);
  assert.deepEqual(first.at(-1).content, [...rich, { type: "text", text: record.text }]);
  assert.deepEqual(f.manager.getEntry(firstAnchor).message.content, rich);
  assert.equal(f.manager.getEntry(original).message.content, "No peers");

  f.peers([{ ...alpha, state: "running", role: "small" }, { ...beta, state: "closed" }]);
  assert.deepEqual(f.project(), first);
  assert.equal(f.reads(), 2, "already-recorded anchor does not read a fresh roster");
  f.assistant();
  f.user("State alone is not an update");
  assert.equal(f.project().at(-1).content, "State alone is not an update");
  assert.deepEqual(f.records(), [record]);

  f.assistant();
  f.peers([{ ...alpha, label: "Renamed", state: "running" }, beta]);
  f.user("New roster");
  const renamed = f.project();
  const updated = f.records().at(-1);
  assert.equal(renamed.at(-1).content, "New roster" + updated.text);
  assert.match(updated.text, /"label":"Renamed","state":"running"/);
  assert.equal(renamed.some((message) => typeof message.content !== "string" && message.content.some((part) => part.text === record.text)), true);

  f.assistant();
  f.peers(undefined);
  f.user("No longer in a roster scope");
  assert.equal(f.project().at(-1).content, "No longer in a roster scope");
  assert.deepEqual(f.records(), [record, updated]);

  f.assistant();
  f.peers([]);
  f.user("Peers left");
  assert.match(f.project().at(-1).content, /Peer Roster\]\n\[\]$/);
  f.assistant();
  f.user("Still empty");
  assert.equal(f.project().at(-1).content, "Still empty");
  assert.equal(f.records().length, 3);
});

test("only records on the active post-compaction branch replay, even if Pi keeps the old user message", () => {
  const f = transcript();
  f.peers([alpha]);
  const firstAnchor = f.user("Kept by Pi");
  assert.match(f.project().at(-1).content, /Peer Roster/);
  f.assistant();
  f.manager.appendCompaction("Summary", firstAnchor, 1000);
  const next = f.user("New window");
  const projection = f.project();
  assert.equal(projection.find(({ timestamp }) => timestamp === f.manager.getEntry(firstAnchor).message.timestamp).content, "Kept by Pi");
  assert.match(projection.at(-1).content, /New window[\s\S]*Peer Roster/);
  assert.equal(f.records().length, 2, "same fingerprint still gets a fresh entry in this window");
  assert.deepEqual(f.project(), projection);

  f.manager.branch(next);
  f.peers([beta]);
  const fork = f.project();
  assert.match(fork.at(-1).content, /"label":"Beta"/);
  assert.doesNotMatch(fork.at(-1).content, /"label":"Alpha"/);
  assert.equal(f.records().length, 2, "abandoned branch record is not used as the current anchor");
});
