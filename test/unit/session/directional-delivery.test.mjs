import assert from "node:assert/strict";
import test from "node:test";
import { canControl } from "../../../src/sessions/session-control/can-control.ts";
import { isStrictSuperior } from "../../../src/sessions/session-control/is-strict-superior.ts";
import { createAgentMessaging } from "../../../src/sessions/peer-messaging/assemble-peer-messaging.ts";

const main = { sessionId: "main", main: true, ownerChain: [] };
const secondMain = { sessionId: "second-main", main: true, ownerChain: [] };
const owner = { sessionId: "owner", main: false, ownerChain: [] };
const worker = { sessionId: "worker", main: false, ownerChain: [owner.sessionId] };
const cousin = { sessionId: "cousin", main: false, ownerChain: [owner.sessionId] };
const grandchild = { sessionId: "grandchild", main: false, ownerChain: [worker.sessionId, owner.sessionId] };

const peers = [main, secondMain, owner, worker, cousin, grandchild];
const byId = (id) => peers.find(({ sessionId }) => sessionId === id);

test("peer defaults follow up only toward a strict superior; explicit delivery wins", async () => {
  const sent = [];
  const messaging = createAgentMessaging({
    list: () => peers,
    canControl: (actor, target) => canControl(byId(actor), byId(target)),
    isStrictSuperior: (actor, target) => isStrictSuperior(byId(actor), byId(target)),
    async deliver(to, message, delivery) {
      sent.push([message.sender, to, delivery]);
      return { accepted: true, pending: 1, delivery: "queued" };
    },
  });
  const send = (from, to, delivery) => messaging.send(from.sessionId, { to: to.sessionId, message: "Body", delivery });
  const cases = [
    [worker, owner, undefined, "followUp"], [grandchild, owner, undefined, "followUp"],
    [owner, main, undefined, "followUp"], [main, secondMain, undefined, "steer"],
    [owner, worker, undefined, "steer"], [worker, cousin, undefined, "steer"],
    [worker, owner, "steer", "steer"], [main, secondMain, "followUp", "followUp"],
    [owner, worker, "abort", "abort"],
  ];
  for (const [from, to, explicit] of cases) await send(from, to, explicit);
  await assert.rejects(() => send(worker, owner, "abort"), /requires control authority/);
  assert.deepEqual(sent, cases.map(([from, to, , mode]) => [from.sessionId, to.sessionId, mode]));
});
