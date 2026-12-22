import assert from "node:assert/strict";
import { hostname } from "node:os";
import { test } from "node:test";
import { gatewayFixture } from "../../fixtures/gateway/assemble-gateway.mjs";
import { startCompletionsEndpoint } from "../../fixtures/models/start-completions-endpoint.mjs";

test("GET /prompt tracks provider requests, their parts and changes, announcing each request once", async (t) => {
  const endpoint = await startCompletionsEndpoint(t);
  const f = await gatewayFixture(t, { web: true, endpoint, config: { session: { workerTools: "code" } } });
  await f.stageArtifacts();
  const id = await f.create();
  const announced = [];
  const subscription = f.host.session(id).subscribe(({ type, details }) => { if (type === "state_changed" && details?.prompt) announced.push(details.prompt.requests); });
  t.after(subscription.unsubscribe);
  const get = async (path) => {
    const response = await fetch(`${f.url}/api/sessions/${id}/prompt${path}`, { headers: { Origin: f.url } });
    return { status: response.status, body: await response.json() };
  };
  const prompt = async () => {
    const { status, body } = await get("");
    assert.equal(status, 200);
    return body;
  };
  const turn = async (message) => assert.equal((await f.complete(id, await f.send(id, message))).status, "completed");

  assert.deepEqual(await prompt(), { sessionId: id, latest: null, previousAt: null, diff: null });
  assert.equal((await get("/tools")).status, 404, "nothing is captured before the first request");
  assert.deepEqual([announced, f.state(id).prompt], [[], undefined]);

  await turn("First question");
  const first = await prompt();
  const firstWire = endpoint.bodies[0];
  assert.equal(first.latest.shape, "chat");
  assert.equal(first.latest.provider, "relay");
  assert.equal(first.latest.system.text, firstWire.messages[0].content);
  assert.match(first.latest.system.text, /<kernel>\n/);
  assert.deepEqual(first.latest.system.sections.entries.map(({ key }) => key).filter((key) => key === "kernel" || key === "gateway_calls"), ["kernel", "gateway_calls"]);
  const target = first.latest.system.sections.entries.find(({ key }) => key === "execution_target");
  assert(firstWire.messages[0].content.slice(target.start, target.start + target.chars).includes(hostname()));
  const kernel = first.latest.system.sections.entries.find(({ key }) => key === "kernel");
  assert.match(first.latest.system.text.slice(kernel.start, kernel.start + kernel.chars), /^<kernel>\n[\s\S]*<\/kernel>$/);
  assert.deepEqual(first.latest.tools.map(({ name }) => name), firstWire.tools.map((tool) => tool.function.name));
  assert(first.latest.tools.some(({ name }) => name === "kernel_code"));
  assert.deepEqual(first.latest.messages.count, firstWire.messages.length - 1);
  assert.equal(first.diff, null);
  function hasCredentialKey(value) {
    return value !== null && typeof value === "object" && Object.entries(value).some(([key, child]) =>
      /^(authorization|apiKey)$/i.test(key) || hasCredentialKey(child));
  }
  const containsSecret = (value) => JSON.stringify(value).toLowerCase().includes(endpoint.apiKey.toLowerCase());
  assert.equal(containsSecret(first), false);
  assert.equal(hasCredentialKey(first), false);

  await turn("Second question");
  assert.deepEqual([announced, f.state(id).prompt], [[1, 2], { requests: 2 }]);
  const wire = endpoint.bodies[1];
  const [second, tools, raw] = await Promise.all([prompt(), get("/tools"), get("/raw")]);
  assert.equal(second.latest.seq, 2);
  assert.equal(second.previousAt, first.latest.at);
  assert.equal(second.latest.messages.count, wire.messages.length - 1);
  assert.deepEqual(second.diff.messages, { before: first.latest.messages.count, after: second.latest.messages.count, commonPrefix: first.latest.messages.count, prefixStable: true, firstChange: null });
  assert.deepEqual([second.diff.system.changed, second.diff.tools.reordered, second.diff.modelChanged], [false, false, false]);
  assert.deepEqual([second.diff.tools, second.diff.sections].map((delta) => [delta.added, delta.removed, delta.changed]), [[[], [], []], [[], [], []]]);

  assert.deepEqual(raw.body, { sessionId: id, seq: 2, at: second.latest.at, shape: "chat", payload: wire });
  assert.deepEqual(tools.body.tools.map(({ declaration }) => declaration), wire.tools);
  assert.equal(tools.body.tools.find(({ name }) => name === "kernel_code").exposure, "model-only");
  const conversation = wire.messages.slice(1);
  const pages = [];
  for (let offset = 0; offset < conversation.length; offset += 2) pages.push((await get(`/messages?offset=${offset}&limit=2`)).body);
  assert.deepEqual(pages.flatMap((page) => page.messages), conversation);
  assert.deepEqual(pages.flatMap((page) => page.outline.map(({ role }) => role)), conversation.map(({ role }) => role));
  assert.deepEqual([pages[0].total, pages[0].turnStart, pages[0].seq], [conversation.length, conversation.length - 1, 2]);
  assert.equal((await get("/messages")).body.messages.length, conversation.length, "the default page holds the whole short conversation");
  assert.deepEqual((await get(`/messages?offset=${conversation.length}`)).body.messages, []);

  assert.equal(containsSecret([raw.body, tools.body, pages]), false);
  assert.deepEqual(Object.keys(raw.body.payload), Object.keys(wire));

  for (const bad of ["/messages?limit=0", "/messages?limit=201", "/messages?offset=-1", "/messages?offset=1&offset=2", "/tools?offset=1", "/raw?limit=1", "/messages?skip=1"]) assert.equal((await get(bad)).status, 400, bad);
  assert.equal((await get("/unknown")).status, 404);
  assert.deepEqual(announced, [1, 2], "reading announces nothing");

  const switched = await f.request("nativeAction", { sessionId: id, requestId: crypto.randomUUID(), action: "capabilities", args: { changes: [{ id: "tool:kernel_read", enabled: false }] } });
  assert.equal(switched.status, "completed");
  await turn("Third question");
  const { diff } = await prompt();
  assert.deepEqual(diff.tools.removed.map(({ key }) => key), ["kernel_read"]);
  assert(diff.sections.changed.some(({ key }) => key === "kernel"));
  assert.equal(diff.system.changed, true);
  assert.deepEqual(announced, [1, 2, 3]);
});

test("provider receives the delegation gates, peer etiquette and self-contained spawn brief", async (t) => {
  const endpoint = await startCompletionsEndpoint(t);
  const f = await gatewayFixture(t, { endpoint });
  await f.stageArtifacts();
  const session = await f.create();
  assert.equal((await f.complete(session, await f.send(session, "Start work"))).status, "completed");
  const request = endpoint.bodies.at(-1);
  const prompt = request.messages.find(({ role }) => role === "system").content;
  assert.match(prompt, /Keep top-level planning yourself/);
  assert.match(prompt, /Batch independent slices in one session_spawn call/);
  assert.match(prompt, /end the turn and leave their work and files to them/);
  assert.match(prompt, /ask the sibling, peer, or parent who owns it via session_send/);
  assert.match(prompt, /Answer peer questions from what you already know/);
  assert.match(prompt, /if the reply still leaves a gap, investigate it yourself/);
  const spawn = request.tools.find(({ function: fn }) => fn.name === "session_spawn").function;
  assert.match(spawn.parameters.properties.context.description, /no conversation history/);
  assert.match(spawn.parameters.properties.tasks.items.properties.task.description, /shared context stays in context.*leave shared changes to the parent/);
});
