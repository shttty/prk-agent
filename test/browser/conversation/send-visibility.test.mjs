import assert from "node:assert/strict";
import test from "node:test";
import { fauxAssistantMessage } from "@earendil-works/pi-ai";
import { browserFixture } from "../../fixtures/browser/open-workbench.mjs";
import { text } from "../../fixtures/gateway/assemble-gateway.mjs";
import { until } from "../../fixtures/until.mjs";

const input = "#composer";
const send = "#send-message";
const transcript = "#messages .pi-message-user:not(.pi-message-peer)";
const sending = `${transcript}[data-pending]:has(.pi-message-actions [data-send-state="sending"])`;
const peerBody = "Peer during a held turn";

test("a sent message shows in the conversation at once, then in the SDK queue or history, never twice", async (t) => {
  const release = Promise.withResolvers();
  const f = await browserFixture(t, { config: { session: { workerTools: "direct", idleTimeoutMs: 1_500 } }, async answer(context) {
    if (text(context.messages.at(-1)) === "Hold this turn") await release.promise;
    return fauxAssistantMessage("Controlled response");
  } });
  const idle = await f.create("Idle send");
  const sleeping = await f.create("Sleeping send");
  try {
    await f.open(idle);
    await f.page.locator(input).focus();
    await f.page.locator(`${input}[data-status="idle"]`).waitFor();
    const first = await submit(f, idle, "idle");
    await assertHandoff(f, first);
    await f.complete(idle, first.receipt);
    const running = await f.create("Running send");
    const started = await f.send(running, "Hold this turn");
    await f.open(running);
    await f.page.locator("#composer-form[data-busy]").waitFor();
    const events = [];
    f.client.onEvent((event) => { if (event.sessionId === running) events.push(event); });
    await f.request("subscribe", { sessionId: running });
    const peer = { label: "Peer", sender: idle, messageId: "busy-peer", replyTo: "", expectReply: false, body: peerBody };
    assert.equal((await f.host.session(running).receivePeer(peer, "followUp")).accepted, true, "fixture peer admitted");
    const recalled = "Draft to recall";
    await f.send(running, recalled, { queue: "followUp" });
    const queue = f.page.locator(".pi-pending-queue li");
    await queue.filter({ hasText: recalled }).waitFor();
    assert.deepEqual(await queue.allTextContents(), [recalled]);
    await f.page.locator("#restore-queued-messages").click();
    await f.page.waitForFunction(({ input, recalled }) => document.querySelector(input)?.innerText === recalled, { input, recalled });
    const steer = await submit(f, running, "steer", "steer");
    const follow = await submit(f, running, "followUp", "followUp");
    assert.deepEqual(f.state(running).queuedMessages, { steering: [steer.message], followUp: [follow.message] });
    release.resolve();
    await f.complete(running, started);
    for (const sent of [steer, follow]) {
      await assertHandoff(f, sent);
      // A fast browser can coalesce these SDK events into one paint; still require the real transfer frame.
      const delivery = events.find((event) => event.details?.sdkType === "queue_update" && event.details.receivingUserText === sent.message);
      const finished = events.find((event) => event.details?.sdkType === "message_end" && text(event.details.message) === sent.message);
      assert(delivery && delivery.sequence < finished?.sequence, `SDK receiving text missing for ${sent.message}`);
    }
    await until(async () => (await f.request("state", { sessionId: sleeping })).state === "sleeping", "fixture session sleeping");
    const wake = Promise.withResolvers();
    await f.page.route(`**/api/sessions/${sleeping}/wake`, async (route) => { await wake.promise; await route.continue(); });
    try {
      await f.page.setViewportSize({ width: 390, height: 844 });
      await f.open(sleeping);
      await f.page.locator(`${input}[data-status="sleeping"]`).waitFor();
      // Focusing the composer starts /wake independently of /send. Complete it while /send is still blocked.
      const last = await submit(f, sleeping, "sleeping", undefined, async (message) => {
        wake.resolve();
        await f.page.locator(`${input}[data-status="idle"]`).waitFor();
        assert.equal(await f.page.locator(sending).filter({ hasText: message }).count(), 1,
          "waking replaced the stream before the send reached the Gateway and lost the pending bubble");
      });
      await assertHandoff(f, last);
      await f.complete(sleeping, last.receipt);
    } finally { wake.resolve(); }
    const summary = Promise.withResolvers();
    f.provider.setResponses([() => summary.promise, fauxAssistantMessage("Next reply"), fauxAssistantMessage("Final reply")]);
    try {
      const compact = await f.send(sleeping, "/compact");
      await f.page.locator('#operation-state[data-stage="compacting"]').waitFor();
      const sent = await submit(f, sleeping, "compaction", "steer");
      assert.deepEqual([sent.receipt.queued, sent.receipt.code], [true, "compacting"]);
      await f.page.locator(`${transcript}[data-pending] [data-send-state="compacting"]`).waitFor();
      summary.resolve(fauxAssistantMessage("Summary"));
      await f.complete(sleeping, compact);
      await assertHandoff(f, sent);
    } finally { summary.resolve(fauxAssistantMessage("Summary")); }
  } finally {
    release.resolve();
  }
});

async function submit(f, id, label, mode, beforeAdmit) {
  const message = `Sent from ${label}`;
  const path = `/api/sessions/${id}/send`;
  await f.page.locator(input).fill(message);
  await f.page.evaluate(({ input, send, transcript, sending, message, mode }) => {
    const queue = ".pi-pending-queue li";
    const count = (selector) => [...document.querySelectorAll(selector)].filter((node) => node.checkVisibility() && node.textContent.includes(message)).length;
    const begin = () => {
      const start = performance.now();
      const samples = [];
      (window.sendMeasures ??= {})[message] = samples;
      const sample = () => {
        const composer = document.querySelector(input);
        const draft = composer?.innerText === message;
        const queueCopies = count(queue);
        const body = count(transcript);
        const recorded = count(`${transcript}[data-entry-id]`);
        const scroll = document.querySelector("#transcript");
        const viewport = scroll.getBoundingClientRect();
        const onScreen = [...document.querySelectorAll(transcript)].some((node) => {
          const rect = node.getBoundingClientRect();
          return node.textContent.includes(message) && rect.top < viewport.bottom && rect.bottom > viewport.top;
        });
        const elapsed = +(performance.now() - start).toFixed(1);
        samples.push({ ms: elapsed, draft, sending: count(sending), queue: queueCopies, body, recorded, onScreen });
        if (elapsed < 8_000 && !recorded) requestAnimationFrame(sample);
      };
      requestAnimationFrame(sample);
    };
    if (mode !== "steer") {
      // Capture before the composer consumes handled keys to keep them out of Lexical.
      const onEnter = (event) => {
        if (event.key !== "Enter" || event.target !== document.querySelector(input)) return;
        document.removeEventListener("keydown", onEnter, true);
        begin();
      };
      document.addEventListener("keydown", onEnter, true);
    } else document.querySelector(send).addEventListener("click", begin, { once: true, capture: true });
  }, { input, send, transcript, sending, message, mode });
  const response = f.page.waitForResponse((res) => res.request().method() === "POST" && new URL(res.url()).pathname === path);
  void response.catch(() => {});
  const release = Promise.withResolvers();
  await f.page.route(`**${path}`, async (route) => { await release.promise; await route.continue(); }, { times: 1 });
  try {
    if (mode === "steer") await f.page.locator(send).click();
    else await f.page.locator(input).press(mode === "followUp" ? "Control+Enter" : "Enter");
    await f.page.waitForFunction((message) => window.sendMeasures[message]?.length, message);
    const first = await f.page.evaluate((message) => window.sendMeasures[message][0], message);
    assert.equal(first.body, 1, `not in the conversation at once, before Gateway admission: ${JSON.stringify(first)}`);
    assert.equal(first.sending, 1, `the first bubble is not marked sending: ${JSON.stringify(first)}`);
    assert.equal(await f.page.locator('#operation-state[data-stage="sending"]').count(), 0, "the composer repeats the bubble status");
    assert.equal(first.onScreen, true, `first pending bubble below the viewport: ${JSON.stringify(first)}`);
    assert.equal(first.draft, false, `draft did not move to the conversation: ${JSON.stringify(first)}`);
    await beforeAdmit?.(message);
  } finally { release.resolve(); }
  const reply = await response;
  const receipt = await reply.json();
  assert.equal(receipt.accepted, true, JSON.stringify(receipt));
  assert.equal(reply.request().postDataJSON().queue, mode);
  await f.page.waitForFunction(({ message, input }) => document.querySelector(input)?.innerText !== message, { message, input });
  return { message, receipt, initial: !mode };
}

async function assertHandoff(f, { message, initial }) {
  await f.page.locator(transcript).filter({ hasText: message }).waitFor();
  await f.page.waitForFunction((message) => window.sendMeasures[message]?.at(-1)?.recorded === 1, message);
  const samples = await f.page.evaluate((message) => window.sendMeasures[message], message);
  for (const sample of samples) {
    const frame = `${message}: ${JSON.stringify(sample)}`;
    assert(!sample.draft, `sent input reappeared in the composer: ${frame}`);
    assert.equal(sample.queue + sample.body, 1, `input disappeared or duplicated: ${frame}`);
    if (initial) assert(sample.body === 1, `turn-opening message left the conversation: ${frame}`);
  }
  assert.equal(await f.page.locator(transcript).filter({ hasText: message }).count(), 1, message);
}
