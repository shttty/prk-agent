import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline";

export async function startChromium(t) {
  assert(process.env.PI_TEST_CHROMIUM, "Set PI_TEST_CHROMIUM to the Chromium executable");
  const profile = await mkdtemp(join(tmpdir(), "prk-cdp-"));
  const child = spawn(process.env.PI_TEST_CHROMIUM, [
    "--headless", "--no-sandbox", "--no-first-run", "--no-default-browser-check",
    "--disable-background-networking", "--remote-debugging-address=127.0.0.1", "--remote-debugging-port=0",
    `--user-data-dir=${profile}`, "about:blank",
  ], { stdio: ["ignore", "ignore", "pipe"] });
  const listening = Promise.withResolvers();
  let stderr = "";
  const prefix = "DevTools listening on ";
  createInterface({ input: child.stderr }).on("line", (line) => {
    if (line.startsWith(prefix)) listening.resolve(line.slice(prefix.length));
    else stderr = `${stderr}${line}\n`.slice(-4000);
  });
  child.once("error", listening.reject);
  const exited = new Promise((resolve) => child.once("close", (code, signal) => {
    listening.reject(new Error(`Chromium exited before DevTools was ready (${code ?? signal}): ${stderr}`));
    resolve();
  }));
  t.after(async () => {
    child.kill();
    const kill = setTimeout(() => child.kill("SIGKILL"), 2000).unref();
    try { await exited; }
    finally { clearTimeout(kill); await rm(profile, { recursive: true, force: true }); }
  });
  const timeout = setTimeout(() => listening.reject(new Error(`Chromium did not expose DevTools: ${stderr}`)), 5000);
  let endpoint;
  try { endpoint = new URL(await listening.promise); }
  finally { clearTimeout(timeout); }
  endpoint.protocol = "http:";

  return {
    async listPages() { return (await (await request("/json/list")).json()).filter(({ type }) => type === "page"); },
    async createPage(url) { return (await request(`/json/new?${encodeURIComponent(url)}`, { method: "PUT" })).json(); },
    async closePage(id) { await (await request(`/json/close/${id}`)).text(); },
    async activatePage(id) { await (await request(`/json/activate/${id}`)).text(); },
  };

  async function request(path, options) {
    const response = await fetch(new URL(path, endpoint), { signal: AbortSignal.timeout(5000), ...options });
    assert.equal(response.status, 200, `Chromium DevTools ${path}`);
    return response;
  }
}
