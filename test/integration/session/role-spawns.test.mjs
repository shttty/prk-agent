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
  assert.match(small.errors[0].error, /This role or delegation policy does not allow spawning child sessions\./);
  const refused = await outcome("REVIEWER_TRY");
  assert.equal(refused.isError, true);
  assert.match(refused.errors[0].error, /may only spawn roles: task; requested "small"\./);
  assert(!(await rows()).some(({ label }) => ["TOO_DEEP", "FROM_SMALL", "REVIEWER_SMALL"].includes(label)));

  assert.match(prompts.get("SMALL_TRY"), /^Your role or delegation policy has no spawnable roles; handle the task directly\.$/m);
  assert.doesNotMatch(prompts.get("SMALL_TRY"), /Roles for session_spawn/);
  assert(prompts.get("TASK_ONE").includes(`Roles for session_spawn:\nsmall: ${defaults.roles.small.description}\ntask: ${defaults.roles.task.description}\nOmit role for task.`));
  assert(prompts.get("REVIEWER_TRY").includes(`Roles for session_spawn:\ntask: ${defaults.roles.task.description}\nOmit role for task.`));

  assert.equal((await f.complete(owner, await f.send(owner, "List roles"))).status, "completed");
  const names = [...prompts.get("List roles").matchAll(/^([\w-]+)(?:: .*)?$/gm)].map((match) => match[1])
    .filter((name) => ["reviewer", "small", "task"].includes(name));
  assert.deepEqual(names, ["reviewer", "small", "task"]);
  assert.match(prompts.get("List roles"), /^reviewer: Reviews work\.$/m);
});

test("spawn and prompt agree on role and delegation policy intersections", async (t) => {
  const prompts = new Map();
  const spawn = (task, role) => ({ task, label: task, role });
  const noSpawns = tool("session_spawn", { context: "None", tasks: [spawn("NONE_REFUSED", "task")] });
  const f = await gatewayFixture(t, {
    config: {
      session: { workerTools: "direct", delegation: "root-only" },
      derivation: {
        roles: { reviewer: { delegation: "review", spawns: ["small", "task"] }, leaf: {} },
        delegationPolicies: {
          "root-only": { scope: "session", prompt: "Root policy.", spawns: ["task", "reviewer"] },
          review: { scope: "session", prompt: "Review policy.", spawns: ["small", "leaf"] },
          none: { scope: "session", prompt: "Do not spawn.", spawns: [] },
        },
      },
    },
    answer(context) {
      const last = context.messages.at(-1);
      if (last?.role !== "user") return fauxAssistantMessage("Controlled reply.");
      const key = text(last).match(/# Your assignment\n(\w+)/)?.[1] ?? text(last);
      prompts.set(key, getCurrentSystemMessage(context.messages)?.sections?.sessions);
      if (key === "ROOT") return tool("session_spawn", { context: "Root", tasks: [spawn("REVIEW", "reviewer"), spawn("ROOT_REFUSED", "small"), spawn("NO_ROLE_POLICY", "task")] });
      if (key === "REVIEW") return tool("session_spawn", { context: "Review", tasks: [spawn("ALLOWED", "small"), spawn("POLICY_REFUSED", "task"), spawn("ROLE_REFUSED", "leaf")] });
      if (key === "NO_SPAWNS") return noSpawns;
      return fauxAssistantMessage("Controlled reply.");
    },
  });
  await f.stageArtifacts();
  const owner = await f.create("Root");
  const result = (id) => f.state(id).messages.filter(({ role, toolName }) => role === "toolResult" && toolName === "session_spawn").at(-1);
  const turn = async (text) => assert.equal((await f.complete(owner, await f.send(owner, text))).status, "completed");
  await turn("ROOT");
  const rootSpawn = JSON.parse(text(result(owner)));
  assert.deepEqual(rootSpawn.children.map(({ index }) => index), [0, 2]);
  assert.match(rootSpawn.errors[0].error, /role and delegation policy may only spawn roles: reviewer, task/);
  const reviewId = rootSpawn.children[0].sessionId;
  const reviewSpawn = JSON.parse(text(await until(() => result(reviewId), "reviewer spawn")));
  assert.deepEqual(reviewSpawn.children.map(({ index }) => index), [0]);
  assert.deepEqual(reviewSpawn.errors.map(({ index }) => index), [1, 2]);
  for (const { error } of reviewSpawn.errors) assert.match(error, /role and delegation policy may only spawn roles: small/);
  assert.match(prompts.get("ROOT"), /^Delegation policy: root-only\. Root policy\.$/m);
  assert.match(prompts.get("REVIEW"), /^Roles for session_spawn:\nsmall: .+\nPass an explicit role\.$/m);
  assert.match(prompts.get("REVIEW"), /^Delegation policy: review\. Review policy\.$/m);
  const unconfigured = await until(() => prompts.get("NO_ROLE_POLICY"), "policy-free child prompt");
  assert.doesNotMatch(unconfigured, /Delegation policy:/);
  assert.match(unconfigured, /^Roles for session_spawn:\nsmall: .+\ntask: /m, "a child with an unset role policy does not inherit the root restriction");

  await until(() => f.host.session(owner).isIdle, "root finished handling child idle notifications");
  assert.equal((await f.request("nativeAction", { sessionId: owner, requestId: crypto.randomUUID(), action: "delegation", args: { level: "none" } })).status, "completed");
  await turn("NO_SPAWNS");
  const refused = result(owner);
  assert.equal(refused.toolCallId, noSpawns.content[0].id);
  assert.match(JSON.parse(text(refused)).errors[0].error, /role or delegation policy does not allow spawning/);
  assert.match(prompts.get("NO_SPAWNS"), /no spawnable roles/);
  assert.doesNotMatch(prompts.get("NO_SPAWNS"), /Delegation policy:/);
});
