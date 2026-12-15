import assert from "node:assert/strict";
import test from "node:test";
import { fauxAssistantMessage, getCurrentTools } from "@earendil-works/pi-ai";
import { gatewayFixture, text, tool } from "../../fixtures/gateway/assemble-gateway.mjs";

const groupId = "group:tools:package:<inline:shake>";

test("the inline shake group switches off both the command and entry_read without a reload", async (t) => {
  const f = await gatewayFixture(t, { web: true, config: { session: { workerTools: "direct", hostExpandPromptTemplates: false } } });
  await f.stageArtifacts();
  const id = await f.create();
  const action = (args) => f.request("nativeAction", { sessionId: id, requestId: crypto.randomUUID(), action: "capabilities", args });
  const catalog = () => f.request("nativeCapabilities", { sessionId: id });
  const settings = await fetch(`${f.url}/api/capabilities`);
  assert(settings.ok);
  const { catalog: settingsCatalog } = await settings.json();
  for (const initial of [settingsCatalog, (await action({})).data]) {
    assert(initial.groups.some(({ id, enabled, name }) => id === groupId && enabled && name === "shake"));
    assert(initial.entries.some(({ name, group, enabled }) => name === "entry_read" && group === groupId && enabled));
  }
  assert.equal((await catalog()).commands.find(({ name }) => name === "shake").availability.enabled, true);
  assert.equal((await f.complete(id, await f.send(id, "/shake"))).status, "completed");
  assert.equal(f.state(id).extensionUi.notifications.at(-1).details.reason, "shake-empty");
  const callCount = f.provider.state.callCount;
  assert.equal(callCount, 0, "explicit /shake works with template expansion disabled and never calls the model");

  assert.equal((await action({ changes: [{ id: groupId, enabled: false }] })).status, "completed");
  const disabled = (await catalog()).commands.find(({ name }) => name === "shake");
  assert.equal(disabled.hidden, true);
  assert.equal(disabled.availability.enabled, false);
  const rejected = await f.send(id, "/shake keep=0");
  assert.equal(rejected.accepted, false);
  assert.equal(rejected.executed, false);
  assert.match(rejected.error, /plugin group is disabled/u);
  assert.equal(f.provider.state.callCount, callCount);
  assert.equal((await catalog()).target.current.requiresReload, false);

  let blocked;
  f.provider.setResponses([
    ({ messages }) => {
      assert(!getCurrentTools(messages).some(({ name }) => name === "entry_read"));
      return tool("entry_read", { entry_id: "not-a-real-entry" });
    },
    ({ messages }) => { blocked = messages.at(-1); return fauxAssistantMessage("Blocked."); },
  ]);
  assert.equal((await f.complete(id, await f.send(id, "Try the disabled entry reader"))).status, "completed");
  assert.equal(blocked.isError, true);
  assert.match(text(blocked), /entry_read is disabled in this session\./u);
});
