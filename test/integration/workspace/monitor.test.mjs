import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { DEFAULT_MONITOR_OPTIONS } from "../../../src/config/monitor/monitor-options.ts";
import { createMonitorService } from "../../../src/monitor/session-monitor/assemble-session-monitor.ts";
import { createTargetChannels } from "../../../src/target-channel/channels/assemble-channels.ts";
import { openProcessTransport } from "../../../src/target-channel/process-transport/open.ts";
import { createTargetEnvironments } from "../../../src/target-environment/connection/assemble-environments.ts";
import { until } from "../../fixtures/until.mjs";

test("a session rejoining a shared cwd gets a fresh directory sample without a tool call", async (t) => {
  const python = process.env.PI_TEST_PYTHON;
  assert(python, "PI_TEST_PYTHON must name a test interpreter");
  const cwd = await mkdtemp(join(tmpdir(), "prk-monitor-"));
  const environments = createTargetEnvironments({ resolve: () => ({ local: true }) });
  const channels = createTargetChannels({
    options: { startTimeoutMs: 10_000 },
    async open(machine, signal, limits) {
      const lease = await environments.acquire(machine);
      return { transport: await openProcessTransport(lease, python, cwd, signal, 10_000, limits), command: "" };
    },
  });
  const monitor = createMonitorService({
    options: DEFAULT_MONITOR_OPTIONS, channels,
    processRoots: () => [], onDetachedChanged: () => {},
    agentChanges: () => ({ added: 0, removed: 0, files: [] }), agentDiff: () => "",
    log: (message) => t.diagnostic(message),
  });
  t.after(async () => { await monitor.close(); await rm(cwd, { recursive: true, force: true }); });
  execFileSync("git", ["init", "--quiet", cwd]);
  const keeper = { sessionId: "keeper", machine: "fixture", cwd };
  const waking = { ...keeper, sessionId: "waking" };
  const changes = () => monitor.get(waking.sessionId)?.changes;

  monitor.setSessions([keeper, waking]);
  await until(() => changes()?.source === "git", "initial directory sample for both sessions");
  assert.equal(monitor.get(keeper.sessionId)?.changes?.source, "git");
  monitor.setSessions([keeper]);
  assert.equal(monitor.get(waking.sessionId)?.state, "stopped");
  assert.equal(monitor.get(keeper.sessionId)?.state, "ok");
  await writeFile(join(cwd, "while-asleep.txt"), "new line\n");

  monitor.setSessions([keeper, waking]);
  const sample = await until(() => {
    const value = changes();
    return value?.source === "git" && value.files.some((file) => file.path === "while-asleep.txt") && value;
  }, "fresh directory sample after rejoining a still-watched cwd", 3_000);
  assert.equal(sample.added, 1);
});
