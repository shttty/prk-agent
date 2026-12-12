import { spawn } from "node:child_process";
import { globSync, lstatSync } from "node:fs";
import { mkdtemp } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { openTestScratch } from "./scratch/open-test-scratch.mjs";
import { testEnvironment } from "./scratch/test-environment.mjs";

const root = fileURLToPath(new URL("../../", import.meta.url));
const node = process.execPath;
const npm = process.env.npm_execpath;
const totalStarted = performance.now();
const [mode, ...files] = process.argv.slice(2);
const full = mode === "check";
if (!npm || (mode !== "test" && !full) || (full && files.length)) {
  throw new Error("Use npm test [-- <test files...>] or npm run check (no arguments)");
}
const selected = selectTests(files);
const integration = full || selected.integration.size > 0;
const browser = full || selected.browser.size > 0;
const focused = files.length > 0 && !integration && !browser;
const required = ["PI_TEST_PYTHON", "PI_TEST_PLAYWRIGHT", "PI_TEST_CHROMIUM"];
if (browser && required.some((name) => !process.env[name])) {
  throw new Error(`Set ${required.join(", ")}; see docs/kernel-recovery.md#test-environment`);
}
const scratch = openTestScratch();
const reporter = "./scripts/verification/report-cases.mjs";
const webResolver = "./scripts/verification/resolve-web-sources.mjs";
try {
  const checks = [
    cases("unit", 30, 4),
    run("typecheck", node, ["node_modules/typescript/bin/tsc", "--noEmit"], 59),
    run("web typecheck", node, ["node_modules/typescript/bin/tsc", "-p", "web/tsconfig.json"], 59),
    run("contract lint", node, ["scripts/verification/lint-contract.mjs"], 59),
    run("structure lint", node, ["scripts/verification/lint-structure.mjs"], 59),
  ];
  if (!focused) checks.push(run("web lint", node, [npm, "--prefix", "web", "run", "lint"], 59));
  const fast = await Promise.all(checks);
  const fastInBudget = summarize(focused ? "npm test (focused)" : "npm test", 60);
  const fastPassed = fast.every(Boolean) && fastInBudget;
  const slow = [];
  if (fastPassed) {
    if (integration) slow.push(cases("integration", 240, 6));
    if (full) slow.push(run("web build", node, [npm, "--prefix", "web", "run", "build", "--",
      "--configLoader", "native", "--outDir", join(scratch.path, "web-dist")], 300));
  }
  const results = await Promise.all(slow);
  // Browser and integration both boot Gateways and kernels; run side by side they starve each other's timing assertions.
  if (fastPassed && browser) results.push(await cases("browser", 420, 4));
  const inBudget = (!integration && !browser) || summarize(full ? "npm run check" : "npm test (selected)", 720);
  if (!fastPassed || !results.every(Boolean) || !inBudget) process.exitCode = 1;
} finally {
  if (!scratch.close()) process.exitCode = 1;
}

function layerPattern(layer) {
  return `test/${layer}/**/*.test.mjs`;
}

function selectTests(files) {
  const selected = { unit: new Set(), integration: new Set(), browser: new Set() };
  if (!files.length) return selected;
  const available = new Set(globSync(Object.keys(selected).map(layerPattern), { cwd: root }));
  for (const input of files) {
    const file = input.replace(/^\.\//, "");
    if (!available.has(file) || !lstatSync(join(root, file)).isFile()) {
      throw new Error(`Expected an existing test/{unit,integration,browser}/**/*.test.mjs file: ${input}`);
    }
    selected[file.split("/")[1]].add(file);
  }
  return selected;
}

function cases(layer, seconds, concurrency) {
  // A slow selection includes the entire fast suite, even when unit files were named too.
  const paths = full || (layer === "unit" && !focused) ? [layerPattern(layer)] : selected[layer];
  return run(layer, node, ["--import", webResolver, "--test", `--test-concurrency=${concurrency}`,
    `--test-reporter=${reporter}`, ...paths], seconds);
}

function summarize(label, budget) {
  const seconds = (performance.now() - totalStarted) / 1000;
  console.log(`${label}: ${seconds.toFixed(2)}s / ${budget}s${seconds >= budget ? " OVER BUDGET" : ""}`);
  return seconds < budget;
}

async function run(label, command, args, budget) {
  const started = performance.now();
  const folder = await mkdtemp(join(scratch.path, "layer-"));
  const env = {
    ...testEnvironment(folder, scratch.path),
    PATH: process.env.PATH, LANG: "C.UTF-8", PI_TEST_OLD_BASH: process.env.PI_TEST_OLD_BASH,
    ...Object.fromEntries(required.map((key) => [key, process.env[key]])),
  };
  const child = spawn(command, args, { cwd: root, env, detached: true, stdio: ["ignore", "pipe", "pipe"] });
  const timings = [];
  let output = "", pending = "", expired = false;
  child.stderr.on("data", (chunk) => { output += chunk; });
  child.stdout.setEncoding("utf8").on("data", (chunk) => {
    const lines = (pending + chunk).split("\n");
    pending = lines.pop();
    for (const line of lines) {
      if (line.startsWith("PRK_CASE ")) timings.push(JSON.parse(line.slice(9)));
      else output += `${line}\n`;
    }
  });
  const timer = setTimeout(() => { expired = true; signalGroup(child, "SIGTERM"); }, budget * 1000);
  const killed = setTimeout(() => signalGroup(child, "SIGKILL"), budget * 1000 + 2000);
  let code;
  try {
    code = await new Promise((resolve, reject) => {
      child.once("error", reject);
      child.once("close", resolve);
    });
  } finally {
    clearTimeout(timer);
    clearTimeout(killed);
    if (expired) signalGroup(child, "SIGKILL");
  }
  const seconds = (performance.now() - started) / 1000;
  const over = expired || seconds > budget;
  const passed = code === 0 && !over;
  console.log(`${passed ? "PASS" : "FAIL"} ${label}: ${seconds.toFixed(2)}s / ${budget}s${over ? " OVER BUDGET" : ""}${code !== 0 ? ` (exit ${code})` : ""}`);
  const slowest = timings.sort((a, b) => b.ms - a.ms).slice(0, 10);
  for (const { name, ms, status, note } of [...slowest, ...timings.slice(10).filter(({ status }) => status !== "PASS")]) {
    console.log(`  ${(ms / 1000).toFixed(3)}s  ${status}  ${name}${note ? ` — ${note}` : ""}`);
  }
  if (!passed) console.error(output + pending);
  return passed;
}

function signalGroup(child, signal) {
  if (!child.pid) return;
  try { process.kill(-child.pid, signal); }
  catch (error) { if (error.code !== "ESRCH") throw error; }
}
