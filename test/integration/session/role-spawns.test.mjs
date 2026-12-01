import assert from "node:assert/strict";
import test from "node:test";
import { fauxAssistantMessage, getCurrentSystemMessage } from "@earendil-works/pi-ai";
import { gatewayFixture, text, tool } from "../../fixtures/gateway/assemble-gateway.mjs";
import { until } from "../../fixtures/until.mjs";

const roles = { reviewer: { description: "Reviews work.", spawns: ["task"] } };

test("task can spawn task up to maxDepth, while leaf and restricted roles obey their spawn list", async (t) => {
  const prompts = new Map();
  const spawn = (task, role) => tool("session_spawn", { context: "Nested", tasks: [{ task, label: task, ...(role ? { role } : {}) }] });
  const f = await gatewayFixture(t, { config: { derivation: { roles } }, answer(context) {
    const last = context.messages.at(-1);
    const body = text(last);
    const key = body.match(/# Your assignment\n(\w+)/)?.[1] ?? body;
    if (last?.role === "user") prompts.set(key, getCurrentSystemMessage(context.messages)?.sections?.sessions);
    if (key === "SMALL_TRY") return spawn("FROM_SMALL");
    if (key === "REVIEWER_TRY") return spawn("REVIEWER_SMALL", "small");
    if (key === "TASK_ONE") return spawn("TASK_TWO");
    if (key === "TASK_TWO") return spawn("TASK_THREE", "task");
    if (key === "TASK_THREE") return spawn("TOO_DEEP");
    return fauxAssistantMessage("Controlled reply.");
  } });
  await f.stageArtifacts();
  const owner = await f.create("Owner");
  const tasks = [{ task: "TASK_ONE", label: "TASK_ONE" }, { task: "SMALL_TRY", label: "SMALL_TRY", role: "small" },
    { task: "REVIEWER_TRY", label: "REVIEWER_TRY", role: "reviewer" }];
  const spawned = await f.send(owner, `TOOL ${JSON.stringify({ name: "session_spawn", args: { context: "Roles", tasks } })}`);
  assert.equal((await f.complete(owner, spawned)).status, "completed");
  const rows = async () => (await f.request("workbench")).sessions;
  const outcome = async (label) => {
    const row = await until(async () => (await rows()).find((item) => item.label === label), `${label} row`);
    const result = await until(() => f.state(row.sessionId).messages.find((message) => message.role === "toolResult" && message.toolName === "session_spawn"), `${label} spawn result`);
    return { role: row.derivation.role, instructions: row.derivation.instructions, isError: result.isError === true, ...JSON.parse(text(result)) };
  };

  const { defaults } = await f.request("derivationGet");
  const first = await outcome("TASK_ONE");
  assert.equal(first.role, "task");
  assert.equal(first.instructions, `${defaults.defaultInstructions}\n${defaults.roles.task.instructions}`);
  assert.equal(first.isError, false);
  assert.equal(first.children.length, 1);
  const second = await outcome("TASK_TWO");
  assert.equal(second.role, "task");
  assert.equal(second.isError, false);
  assert.equal(second.children.length, 1);
  const third = await outcome("TASK_THREE");
  assert.equal(third.role, "task");
  assert.equal(third.isError, true);
  assert.match(third.errors[0].error, /Maximum derivation depth 3 reached; child depth 4 is not allowed\./);

  const small = await outcome("SMALL_TRY");
  assert.equal(small.instructions, `${defaults.defaultInstructions}\n${defaults.roles.small.instructions}`);
  assert.equal(small.isError, true);
  assert.match(small.errors[0].error, /This role cannot spawn child sessions\./);
  const refused = await outcome("REVIEWER_TRY");
  assert.equal(refused.isError, true);
  assert.match(refused.errors[0].error, /may only spawn roles: task; requested "small"\./);
  assert(!(await rows()).some(({ label }) => ["TOO_DEEP", "FROM_SMALL", "REVIEWER_SMALL"].includes(label)));

  assert.match(prompts.get("SMALL_TRY"), /^Your role has no spawnable roles; handle the task directly\.$/m);
  assert.doesNotMatch(prompts.get("SMALL_TRY"), /Roles for session_spawn/);
  assert(prompts.get("TASK_ONE").includes(`Roles for session_spawn:\nsmall: ${defaults.roles.small.description}\ntask: ${defaults.roles.task.description}\nOmit role for task.`));
  assert(prompts.get("REVIEWER_TRY").includes(`Roles for session_spawn:\ntask: ${defaults.roles.task.description}\nOmit role for task.`));

  assert.equal((await f.complete(owner, await f.send(owner, "List roles"))).status, "completed");
  const names = [...prompts.get("List roles").matchAll(/^([\w-]+)(?:: .*)?$/gm)].map((match) => match[1])
    .filter((name) => ["reviewer", "small", "task"].includes(name));
  assert.deepEqual(names, ["reviewer", "small", "task"]);
  assert.match(prompts.get("List roles"), /^reviewer: Reviews work\.$/m);
});
