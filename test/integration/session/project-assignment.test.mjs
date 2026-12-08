import assert from "node:assert/strict";
import test from "node:test";
import { gatewayFixture, text } from "../../fixtures/gateway/assemble-gateway.mjs";

test("assigning or clearing a project moves the whole owned session tree", async (t) => {
  const f = await gatewayFixture(t);
  await f.stageArtifacts();
  const parent = await f.create("Parent");
  const unrelated = await f.create("Outside the tree");
  const spawn = async (owner, label) => {
    const request = { name: "session_spawn", args: { context: "Project move", tasks: [{ task: "Wait for more work.", label, lifecycle: "persistent" }] } };
    assert.equal((await f.complete(owner, await f.send(owner, `TOOL ${JSON.stringify(request)}`))).status, "completed");
    const result = f.state(owner).messages.findLast(({ role, toolName }) => role === "toolResult" && toolName === "session_spawn");
    assert.notEqual(result?.isError, true, text(result));
    return JSON.parse(text(result)).children[0].sessionId;
  };
  const child = await spawn(parent, "Child");
  const grandchild = await spawn(child, "Grandchild");
  const tree = [parent, child, grandchild];
  const events = [];
  f.client.onCollectionEvent((event) => { if (event.type === "session_project_assigned") events.push(event); });
  await f.request("subscribeSessions", {});

  for (const project of [{ id: "tree-project", name: "Tree project" }, null]) {
    events.length = 0;
    const updated = await f.request("assignProject", { sessionId: parent, project });
    assert.equal(updated.sessionId, parent);
    assert.equal(updated.projectId, project?.id);
    const { sessions } = await f.request("workbench");
    for (const id of tree) {
      const row = sessions.find(({ sessionId }) => sessionId === id);
      assert.equal(row.projectId, project?.id, `${row.label} project`);
    }
    assert.equal(sessions.find(({ sessionId }) => sessionId === unrelated).projectId, undefined);
    assert.deepEqual(events.map(({ sessionId }) => sessionId).sort(), [...tree].sort());
    for (const { details } of events) assert.equal(details.session.projectId, project?.id);
  }
});
