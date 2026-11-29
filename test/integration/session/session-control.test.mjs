import assert from "node:assert/strict";
import test from "node:test";
import { gatewayFixture } from "../../fixtures/gateway/assemble-gateway.mjs";

test("root stays outside projects, and a departing project supervisor is replaced", async (t) => {
  const f = await gatewayFixture(t);
  await f.stageArtifacts();
  const root = await f.create("Root");
  const supervisor = await f.create("First project member");
  const successor = await f.create("Second project member");
  const project = { id: "fixture-project", name: "Fixture project" };
  const assign = (sessionId, project) => f.request("assignProject", { sessionId, project });
  const setRoot = (sessionId) => f.request("setSessionRoot", { sessionId });
  await assign(supervisor, project);
  await assign(successor, project);
  assert.deepEqual(await setRoot(root), { rootSessionId: root, supervisors: { [project.id]: supervisor } });
  await assert.rejects(() => setRoot(supervisor), { code: "INVALID_REQUEST", message: /outside any project/ });
  await assert.rejects(() => assign(root, project), { code: "INVALID_REQUEST", message: /different root session/ });
  await assert.rejects(() => f.request("setProjectSupervisor", { sessionId: root }), { code: "INVALID_REQUEST", message: /must belong to a project/ });
  assert.equal((await f.request("workbench", {})).sessions.find((row) => row.sessionId === root)?.projectId, undefined);
  assert.equal((await f.request("sessionControl", {})).rootSessionId, root);
  const detached = await assign(supervisor, null);
  assert.equal(detached.projectId, undefined);
  assert.deepEqual(await f.request("sessionControl", {}), { rootSessionId: root, supervisors: { [project.id]: successor } });
});
