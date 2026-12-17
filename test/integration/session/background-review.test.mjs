import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import test from "node:test";
import { fauxAssistantMessage, fauxToolCall, getCurrentTools } from "@earendil-works/pi-ai";
import { gatewayFixture, text, tool } from "../../fixtures/gateway/assemble-gateway.mjs";
import { until } from "../../fixtures/until.mjs";

test("child with disabled memory skips memory review and runs non-blocking detached skill/tool review on session_result", async (t) => {
  const childReviewStarted = Promise.withResolvers();
  const releaseChildReview = Promise.withResolvers();
  t.after(() => releaseChildReview.resolve());
  const reviewCalls = [];
  let childTurn = 0;

  const f = await gatewayFixture(t, {
    config: {
      memory: { review: true },
      learning: { review: true, reviewToolCalls: 40, reviewOnResult: true },
      derivation: {
        roles: {
          worker: {
            description: "Worker without memory",
            capabilities: { "group:tools:package:<inline:memory>": false },
          },
        },
      },
    },
    answer(context, options) {
      const last = context.messages.at(-1);
      const body = text(last);
      const declared = getCurrentTools(context.messages).map((item) => item.name);

      if (body.startsWith("PRK background memory review")) {
        reviewCalls.push({ kind: "memory", sessionId: options?.sessionId, cacheRetention: options?.cacheRetention, tools: declared });
        return fauxAssistantMessage("Nothing to save.");
      }
      if (body.startsWith("PRK background skill/tool review")) {
        reviewCalls.push({ kind: "learning", sessionId: options?.sessionId, cacheRetention: options?.cacheRetention, tools: declared });
        childReviewStarted.resolve();
        return releaseChildReview.promise.then(() => fauxAssistantMessage([
          fauxToolCall("skill_manage", {
            action: "create", name: "child-playbook",
            description: "Reusable child triage steps.", whenToUse: "When triaging child fixtures.",
            evidence: "Verified in child task.", procedure: ["Inspect list."], pitfalls: [], verification: ["Confirm list output."],
          }),
          fauxToolCall("prk_library_save", {
            name: "clean_tag", source: "def clean_tag(raw: str) -> str:\n    return raw.strip().lower()",
            signature: "(raw: str) -> str", docstring: "Normalize a tag string.", imports: [], reason: "Normalize tags across tasks",
          }),
        ], { stopReason: "toolUse" }));
      }
      if (last?.role === "toolResult" && (last.toolName === "skill_manage" || last.toolName === "prk_library_save")) {
        return fauxAssistantMessage("Crystallized.");
      }
      if (body.includes("# Your assignment\nHEAVY_CHILD")) {
        childTurn++;
        return tool("session_list", {});
      }
      if (last?.role === "toolResult" && last.toolName === "session_list" && childTurn > 0) {
        return tool("session_result", { summary: "Heavy child finished." });
      }
      return fauxAssistantMessage("Owner acknowledged.");
    },
  });

  await mkdir(join(f.root, "memories"), { recursive: true });
  await writeFile(join(f.root, "memories", "prk-localmemory-override.toml"), "[review]\nuserTurns = 10\ntoolCalls = 1\n");
  await f.stageArtifacts();

  const owner = await f.create("Owner");
  const spawn = f.send(owner, `TOOL ${JSON.stringify({ name: "session_spawn", args: { context: "Test", tasks: [{ task: "HEAVY_CHILD", label: "HEAVY_CHILD", role: "worker" }] } })}`);
  assert.equal((await f.complete(owner, await spawn)).status, "completed");

  await until(() => f.state(owner).messages.find((m) => /Heavy child finished/.test(text(m)) && m.role !== "toolResult"), "parent receives child result while learning review is still paused");
  const archived = await until(async () => (await f.request("workbench")).archive.flatMap((group) => group.sessions).find((row) => row.label === "HEAVY_CHILD"), "temporary child archived without waiting for detached review");
  await childReviewStarted.promise;

  releaseChildReview.resolve();
  const savedSkill = await until(async () => (await f.request("skillsList")).skills.find((entry) => entry.name === "child-playbook"), "staging skill persisted");
  assert.equal(savedSkill.status, "staging");
  const savedTool = await until(async () => (await f.request("toolsList")).tools.find((entry) => entry.name === "clean_tag"), "staging tool persisted");
  assert.equal(savedTool.status, "staging");

  const childMemoryReviews = reviewCalls.filter((call) => call.kind === "memory" && call.sessionId === archived.sessionId);
  assert.equal(childMemoryReviews.length, 0, "child with disabled memory group must never run memory review");

  const childLearningReviews = reviewCalls.filter((call) => call.kind === "learning" && call.sessionId === archived.sessionId);
  assert.equal(childLearningReviews.length, 1, "child runs at most one learning review");
  assert.equal(childLearningReviews[0].cacheRetention, "none");
  assert(childLearningReviews[0].tools.includes("skill_manage"));
  assert(childLearningReviews[0].tools.includes("prk_library_save"));
  assert(!childLearningReviews[0].tools.includes("memory"));
});

test("top-level session triggers memory review and learning review independently with cacheRetention none and notices", async (t) => {
  const reviewCalls = [];
  const f = await gatewayFixture(t, {
    config: {
      memory: { review: true },
      learning: { review: true, reviewToolCalls: 2, reviewOnResult: true },
    },
    answer(context, options) {
      const last = context.messages.at(-1);
      const body = text(last);
      const declared = getCurrentTools(context.messages).map((item) => item.name);

      if (body.startsWith("PRK background memory review")) {
        reviewCalls.push({ kind: "memory", sessionId: options?.sessionId, cacheRetention: options?.cacheRetention, tools: declared, messages: context.messages.map(text) });
        return fauxAssistantMessage([fauxToolCall("memory", {
          operations: [{ target: "memory", action: "add", content: "Fixture note from review." }],
        })], { stopReason: "toolUse" });
      }
      if (body.startsWith("PRK background skill/tool review")) {
        reviewCalls.push({ kind: "learning", sessionId: options?.sessionId, cacheRetention: options?.cacheRetention, tools: declared });
        return fauxAssistantMessage([fauxToolCall("skill_manage", {
          action: "create", name: "top-level-skill",
          description: "Reusable top-level workflow.", whenToUse: "When repeating workflow.",
          evidence: "Observed in main session.", procedure: ["Run check."], pitfalls: [], verification: ["Pass check."],
        })], { stopReason: "toolUse" });
      }
      if (last?.role === "toolResult" && (last.toolName === "memory" || last.toolName === "skill_manage")) {
        return fauxAssistantMessage("Saved.");
      }
      return fauxAssistantMessage("Turn done.");
    },
  });

  await mkdir(join(f.root, "memories"), { recursive: true });
  await writeFile(join(f.root, "memories", "prk-localmemory-override.toml"), "[review]\nuserTurns = 10\ntoolCalls = 1\n");
  await f.stageArtifacts();

  const id = await f.create("TopLevel");
  const toggle = async () => f.complete(id, await f.send(id, "/memories readonly"));
  await toggle();
  await f.complete(id, await f.send(id, "Read-only marker"));
  await toggle();
  assert.equal((await f.complete(id, await f.send(id, `TOOL ${JSON.stringify({ name: "session_list", args: {} })}`))).status, "completed");
  await until(() => reviewCalls.some((c) => c.kind === "memory" && c.sessionId === id), "memory review triggered at toolCall 1");
  await until(() => f.state(id).messages.some((m) => m.role === "custom" && m.customType === "memory-notice"), "memory-notice emitted");
  assert.equal(reviewCalls.filter((c) => c.kind === "learning").length, 0, "learning review waits for higher threshold");

  assert.equal((await f.complete(id, await f.send(id, `TOOL ${JSON.stringify({ name: "session_list", args: {} })}`))).status, "completed");
  await until(() => reviewCalls.some((c) => c.kind === "learning" && c.sessionId === id), "learning review triggered at toolCall 2");
  await until(() => f.state(id).messages.some((m) => m.role === "custom" && m.customType === "learning-notice"), "learning-notice emitted");

  const memCall = reviewCalls.find((c) => c.kind === "memory" && c.sessionId === id);
  const learnCall = reviewCalls.find((c) => c.kind === "learning" && c.sessionId === id);
  assert.equal(memCall.cacheRetention, "none");
  assert.deepEqual(memCall.tools, ["memory"]);
  assert(!memCall.messages.some((body) => body.includes("Read-only marker")));
  assert(memCall.messages.some((body) => body.includes("session_list")));
  assert.equal(learnCall.cacheRetention, "none");
  assert(!learnCall.tools.includes("memory"));
  assert(learnCall.tools.includes("skill_manage"));
  assert(learnCall.tools.includes("prk_library_save"));
});
