import assert from "node:assert/strict";
import { once } from "node:events";
import { request } from "node:http";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { WebSocket } from "ws";
import { DEFAULT_HTTP_OPTIONS } from "../../../src/config/http/http-options.ts";
import { startWebServer } from "../../../src/http/listener/start-listener.ts";
import { readExtensionZip } from "../../fixtures/browser/read-extension-zip.mjs";

const wsPath = "/api/browser-bridge/ws";
const listPath = "/api/browser-bridge/browsers";
const tab = { targetId: "p-1", tabId: 5, sessionId: "s-5", url: "about:blank", title: "New Tab", shared: true };

test("browser bridge upgrades require same-origin Host, Origin, Fetch-Metadata and a valid name", { timeout: 5000 }, async (t) => {
  const server = await start(t);
  const validPath = `${wsPath}?name=Office`;
  const headers = { Origin: server.url };
  for (const wrongHeaders of [{}, { Origin: "https://unrelated.invalid" }, { ...headers, Host: "localhost:1" }, { ...headers, "Sec-Fetch-Site": "cross-site" }]) {
    assert.equal(await upgradeStatus(server, validPath, wrongHeaders), 403);
  }
  for (const query of ["", "?name=", "?name=%20", "?name=%00", "?name=%FF", "?device=Office", "?name=A&name=B", "?name=A&extra=B"]) {
    assert.equal(await upgradeStatus(server, wsPath + query, headers), 400, query);
  }
  const withQuery = await fetch(server.url + listPath + "?name=Office");
  assert.equal(withQuery.status, 400);
  const nonGet = await fetch(server.url + listPath, { method: "POST", headers });
  assert.equal(nonGet.status, 405);
  assert.equal(nonGet.headers.get("allow"), "GET");
  assert.deepEqual(await browsers(server), []);
});

test("extension download returns an unpackable ZIP and only accepts GET without query parameters", { timeout: 5000 }, async (t) => {
  const server = await start(t);
  const url = server.url + "/api/browser-bridge/extension.zip";
  const download = await fetch(url);
  assert.equal(download.status, 200);
  assert.equal(download.headers.get("content-type"), "application/zip");
  assert.equal(download.headers.get("content-disposition"), 'attachment; filename="prk-browser-bridge.zip"');
  assert.equal(download.headers.get("cache-control"), "no-store");
  assert.equal(download.headers.get("x-content-type-options"), "nosniff");
  assert.equal(download.headers.get("referrer-policy"), "no-referrer");
  assert.equal(download.headers.get("content-security-policy"), "default-src 'none'; frame-ancestors 'none'");
  const bytes = Buffer.from(await download.arrayBuffer());
  assert.equal(Number(download.headers.get("content-length")), bytes.length);
  const files = readExtensionZip(bytes);
  assert.equal(JSON.parse(files.get("prk-browser-bridge/manifest.json").toString("utf8")).manifest_version, 3);

  assert.equal((await fetch(url + "?name=Office")).status, 400);
  for (const method of ["HEAD", "POST"]) {
    const rejected = await fetch(url, { method, headers: { Origin: server.url } });
    assert.equal(rejected.status, 405, method);
    assert.equal(rejected.headers.get("allow"), "GET");
  }
});

test("hello and deltas update registry; invalid text, binary, and disconnect remove entries", { timeout: 5000 }, async (t) => {
  const server = await start(t);
  const { socket, welcome } = await connect(server, "  公司电脑  ");
  assert.equal(welcome.type, "welcome");
  assert.equal(welcome.name, "公司电脑");
  const [initial] = await browsers(server);
  assert.equal(initial.id, welcome.browserId);
  assert.equal(initial.name, welcome.name);
  assert.equal(new URL(welcome.cdpUrl).hostname, "127.0.0.1");
  assert.equal(initial.cdpUrl, welcome.cdpUrl);
  assert.equal(initial.wsUrl, welcome.wsUrl);
  const version = await (await fetch(welcome.cdpUrl + "/json/version/")).json();
  assert.equal(version.webSocketDebuggerUrl, welcome.wsUrl);
  assert.equal((await fetch(welcome.cdpUrl + "/json", { headers: { Origin: "" } })).status, 403);
  assert.equal(await upgradeStatus({ url: welcome.cdpUrl }, "/cdp", { Origin: "" }), 403);
  const fromAlias = new WebSocket(new URL("/devtools/browser", welcome.wsUrl));
  await once(fromAlias, "open");
  const relayClosed = once(fromAlias, "close");
  assert.equal(initial.debugConsole, false);
  assert.equal(new Date(initial.connectedAt).toISOString(), initial.connectedAt);
  assert.deepEqual(initial.tabs, []);
  send(socket, { type: "hello", userAgent: "Chrome", debugConsole: true, tabs: [tab] });
  const [updated] = await waitFor(server, ([entry]) => entry?.debugConsole);
  assert.deepEqual(updated.tabs, [tab]);
  for (const path of ["/json/list", "/json"]) {
    const [listed] = await (await fetch(welcome.cdpUrl + path)).json();
    assert.deepEqual({ id: listed.id, type: listed.type, title: listed.title, url: listed.url }, {
      id: tab.targetId, type: "page", title: tab.title, url: tab.url,
    });
  }
  send(socket, { type: "tabUpdated", tab: { ...tab, title: "Online" } });
  send(socket, { type: "settingsUpdated", name: "Citrix", debugConsole: false });
  const [renamed] = await waitFor(server, ([entry]) => entry?.name === "Citrix");
  assert.equal(renamed.debugConsole, false);
  assert.equal(renamed.tabs[0].title, "Online");
  send(socket, { type: "tabDetached", targetId: tab.targetId, sessionId: tab.sessionId });
  await waitFor(server, ([entry]) => entry?.tabs.length === 0);
  const closed = once(socket, "close");
  socket.close();
  await closed;
  await relayClosed;
  await assert.rejects(fetch(welcome.cdpUrl + "/json/version"));
  await waitFor(server, (entries) => entries.length === 0);

  for (const data of [Buffer.from('{"type":"pong"}'), '{"type":"pong","unknown":true}']) {
    const invalid = await connect(server, "Invalid frame test");
    const rejected = once(invalid.socket, "close");
    invalid.socket.send(data);
    const [code] = await rejected;
    assert.equal(code, 1008);
    assert.deepEqual(await browsers(server), []);
  }
});

test("registry limits concurrent sockets and listener shutdown closes every reverse connection", { timeout: 5000 }, async (t) => {
  const server = await start(t);
  const connected = await Promise.all(Array.from({ length: 16 }, (_, id) => connect(server, `Device ${id}`)));
  assert.equal(new Set(connected.map(({ welcome }) => welcome.browserId)).size, 16);
  assert.equal((await browsers(server)).length, 16);
  assert.equal(new Set(connected.map(({ welcome }) => welcome.cdpUrl)).size, 16);
  assert.equal(await upgradeStatus(server, `${wsPath}?name=Extra`, { Origin: server.url }), 503);
  const disconnected = Promise.all(connected.map(({ socket }) => once(socket, "close")));
  await server.close();
  await disconnected;
  await assert.rejects(fetch(server.url + listPath));
  await Promise.all(connected.map(({ welcome }) => assert.rejects(fetch(welcome.cdpUrl + "/json/version"))));
});

test("reverse WebSocket rejects payloads over 16 MiB", { timeout: 5000 }, async (t) => {
  const server = await start(t);
  const { socket } = await connect(server, "Oversize test");
  const closed = once(socket, "close");
  send(socket, { type: "hello", userAgent: "x".repeat(16 * 1024 * 1024), tabs: [] });
  const [code] = await closed;
  assert.equal(code, 1009);
  assert.deepEqual(await browsers(server), []);
});

test("enabled web token auth guards bridge HTTP, ZIP, and WS until Cookie or Bearer is presented", { timeout: 5000 }, async (t) => {
  const server = await start(t, { enabled: true, rotateOnStart: true });
  const token = server.auth.token;
  assert.equal((await fetch(server.url + listPath)).status, 401);
  assert.equal((await fetch(server.url + "/api/browser-bridge/extension.zip")).status, 401);
  assert.equal(await upgradeStatus(server, `${wsPath}?name=Office`, { Origin: server.url }), 401);
  const redir = await fetch(`${server.url}/?token=${token}`, { redirect: "manual" });
  assert.equal(redir.status, 302);
  assert.equal(redir.headers.get("location"), "/");
  const cookie = redir.headers.get("set-cookie").split(";")[0];
  assert.equal((await fetch(server.url + listPath, { headers: { Cookie: cookie } })).status, 200);
  assert.equal(await upgradeStatus(server, `${wsPath}?name=Office`, { Origin: server.url, Authorization: `Bearer ${token}` }), 101);
});

async function start(t, auth = { enabled: false, rotateOnStart: false }) {
  const server = await startWebServer({}, { host: "127.0.0.1", port: 0, http: { ...DEFAULT_HTTP_OPTIONS, auth } });
  t.after(() => server.close());
  return server;
}

function upgradeStatus(server, path, headers) {
  return new Promise((resolve, reject) => {
    const req = request(server.url + path, { headers: {
      Connection: "Upgrade", Upgrade: "websocket", "Sec-WebSocket-Version": 13,
      "Sec-WebSocket-Key": Buffer.alloc(16).toString("base64"), ...headers,
    } }, (response) => {
      response.resume();
      resolve(response.statusCode);
    });
    req.once("error", reject);
    req.once("upgrade", (response, socket) => {
      socket.destroy();
      resolve(response.statusCode);
    });
    req.end();
  });
}

async function connect(server, name) {
  const url = new URL(`${wsPath}?${new URLSearchParams({ name })}`, server.url);
  url.protocol = "ws:";
  const socket = new WebSocket(url, { origin: server.url, headers: { "Sec-Fetch-Site": "same-origin" } });
  const [data] = await once(socket, "message");
  return { socket, welcome: JSON.parse(data.toString()) };
}

function send(socket, message) {
  socket.send(JSON.stringify(message));
}

async function browsers(server) {
  const response = await fetch(server.url + listPath);
  assert.equal(response.status, 200);
  return (await response.json()).browsers;
}

async function waitFor(server, predicate) {
  for (let i = 0; i < 50; i++) {
    const entries = await browsers(server);
    if (predicate(entries)) return entries;
    await delay(10);
  }
  assert.fail("Browser discovery did not reach the expected state.");
}
