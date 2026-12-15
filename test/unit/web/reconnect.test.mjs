import assert from "node:assert/strict";
import { test } from "node:test";
import { initialState } from "../../../web/workbench/store/initial-state.ts";
import { openEventSource } from "../../../web/workbench/store/session-stream/open-event-source.ts";
import { reconnect } from "../../../web/workbench/store/session-stream/reconnect.ts";
import { openWorkbenchEventSource } from "../../../web/workbench/store/workbench-snapshot/open-workbench-event-source.ts";

class FakeEventSource {
  static CONNECTING = 0;
  static OPEN = 1;
  static CLOSED = 2;
  static instances = [];

  constructor(url) {
    this.url = url;
    this.readyState = FakeEventSource.CONNECTING;
    this.closed = false;
    this.listeners = new Map();
    this.onopen = null;
    this.onerror = null;
    this.onmessage = null;
    FakeEventSource.instances.push(this);
  }

  addEventListener(type, listener) {
    const list = this.listeners.get(type) ?? [];
    list.push(listener);
    this.listeners.set(type, list);
  }

  emit(type, event = {}) {
    if (type === "open") this.onopen?.(event);
    if (type === "error") this.onerror?.(event);
    for (const listener of this.listeners.get(type) ?? []) listener(event);
  }

  close() {
    this.closed = true;
    this.readyState = FakeEventSource.CLOSED;
  }
}

function createContext(selectedSessionId = "s-1") {
  const state = { ...initialState(), selectedSessionId };
  return {
    apiRoot: "/api",
    state,
    listeners: new Set(),
    source: null,
    sendProgressChecks: new Set(),
    workbenchSource: null,
    selectionToken: 1,
    disposed: false,
    renderTimer: undefined,
    renderPending: null,
    renderFlight: null,
    hiddenAt: null,
    connectionGraceTimer: undefined,
    reconnectTimer: undefined,
    reconnectAttempt: 0,
  };
}

async function withFakeEventSource(run) {
  const previous = globalThis.EventSource;
  FakeEventSource.instances = [];
  globalThis.EventSource = FakeEventSource;
  try {
    return await run();
  } finally {
    globalThis.EventSource = previous;
  }
}

test("a dropped stream closes itself and the shared backoff reopens it; reconnect skips the wait, OPEN streams stay", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout", "Date"] });
  await withFakeEventSource(async () => {
    const ctx = createContext("s-1");
    openWorkbenchEventSource(ctx);
    openEventSource(ctx, "s-1", 1);
    const [wb1, sess1] = FakeEventSource.instances;
    ctx.state = { ...ctx.state, session: { ...ctx.state.session, streamId: "stream-1" } };

    // Both streams drop: each stops the browser's own retry, and one backoff (first try within 1 s) reopens them.
    wb1.emit("error");
    sess1.emit("error");
    assert.equal(wb1.closed && sess1.closed, true);
    assert.equal(ctx.state.session.connection, "connecting");
    assert.equal(ctx.state.session.banner, null);
    assert.notEqual(ctx.state.reconnectAt, null);
    t.mock.timers.tick(1_000);
    assert.equal(FakeEventSource.instances.length, 4);
    assert.equal(ctx.state.reconnectAt, null);
    const [wb2, sess2] = FakeEventSource.instances.slice(2);
    assert.equal(ctx.workbenchSource, wb2);
    assert.equal(ctx.source, sess2);
    // A replacement on the same stream may have missed catalog changes, so its first snapshot reloads the catalog.
    const previousFetch = globalThis.fetch;
    globalThis.fetch = () => new Promise(() => {});
    t.after(() => { globalThis.fetch = previousFetch; });
    sess2.emit("snapshot", { data: "{}" });
    assert.equal(ctx.state.session.nativeCatalog.loading, true);

    // The next drop waits longer; the button (forced reconnect) reopens at once and replaces CONNECTING streams.
    wb2.emit("error");
    assert.notEqual(ctx.state.reconnectAt, null);
    assert.equal(await reconnect(ctx, { force: true }), true);
    assert.equal(ctx.state.reconnectAt, null);
    assert.equal(sess2.closed, true);
    assert.equal(FakeEventSource.instances.length, 6);
    const [wb3, sess3] = FakeEventSource.instances.slice(4);

    // Forced reconnect does not disturb already OPEN streams.
    wb3.readyState = FakeEventSource.OPEN;
    sess3.readyState = FakeEventSource.OPEN;
    await reconnect(ctx, { force: true });
    assert.equal(FakeEventSource.instances.length, 6);
    assert.equal(wb3.closed, false);
    assert.equal(sess3.closed, false);
  });
});

test("a list stream down past the grace is marked lost beside any outcome notice, and clears once it opens", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout", "Date"] });
  await withFakeEventSource(async () => {
    const ctx = createContext(null);
    openWorkbenchEventSource(ctx);
    const [wb1] = FakeEventSource.instances;

    ctx.state = { ...ctx.state, session: { ...ctx.state.session, banner: { text: "send failed", tone: "error" } } };
    wb1.emit("error");
    t.mock.timers.tick(3_000);
    assert.equal(ctx.state.session.banner?.text, "send failed");
    assert.equal(ctx.state.linkLost, "workbench");

    // Forced reconnect works even without a selected session.
    assert.equal(await reconnect(ctx, { force: true }), true);
    const reopened = ctx.workbenchSource;
    reopened.readyState = FakeEventSource.OPEN;
    reopened.emit("open");
    assert.equal(ctx.state.workbenchLinked, true);
    assert.equal(ctx.state.session.banner?.text, "send failed");
    assert.equal(ctx.state.linkLost, null);
  });
});
