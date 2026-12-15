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

test("reconnect({ force: true }) closes CONNECTING streams to skip retry backoff while preserving OPEN ones", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  await withFakeEventSource(async () => {
    const ctx = createContext("s-1");
    openWorkbenchEventSource(ctx);
    openEventSource(ctx, "s-1", 1);
    const [wb1, sess1] = FakeEventSource.instances;

    // Simulate both streams waiting on EventSource auto-reconnect backoff (readyState === CONNECTING); banners wait out the grace.
    wb1.emit("error");
    sess1.emit("error");
    assert.equal(ctx.state.session.connection, "connecting");
    assert.equal(ctx.state.session.banner, null);
    assert.equal(ctx.state.session.pending.has("reconnecting"), true);
    t.mock.timers.tick(3_000);
    assert.equal(ctx.state.session.banner?.connection, "session");

    // Passive reconnect leaves CONNECTING streams alone.
    await reconnect(ctx);
    assert.equal(FakeEventSource.instances.length, 2);
    assert.equal(wb1.closed, false);
    assert.equal(sess1.closed, false);

    // Forced reconnect cancels backoff on both CONNECTING streams immediately.
    const result = await reconnect(ctx, { force: true });
    assert.equal(result, true);
    assert.equal(wb1.closed, true);
    assert.equal(sess1.closed, true);
    assert.equal(FakeEventSource.instances.length, 4);
    const [wb2, sess2] = FakeEventSource.instances.slice(2);
    assert.equal(ctx.workbenchSource, wb2);
    assert.equal(ctx.source, sess2);

    // Forced reconnect does not disturb already OPEN streams.
    wb2.readyState = FakeEventSource.OPEN;
    sess2.readyState = FakeEventSource.OPEN;
    await reconnect(ctx, { force: true });
    assert.equal(FakeEventSource.instances.length, 4);
    assert.equal(wb2.closed, false);
    assert.equal(sess2.closed, false);
  });
});

test("workbench and session connection banners clear only their own connection kind", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  await withFakeEventSource(async () => {
    const ctx = createContext(null);
    openWorkbenchEventSource(ctx);
    const [wb1] = FakeEventSource.instances;

    wb1.emit("error");
    t.mock.timers.tick(3_000);
    assert.equal(ctx.state.session.banner?.connection, "workbench");
    assert.equal(ctx.state.session.banner?.tone, "warning");

    // Forced reconnect works even without a selected session.
    const result = await reconnect(ctx, { force: true });
    assert.equal(result, true);
    assert.equal(wb1.closed, true);
    const wb2 = FakeEventSource.instances[1];
    wb2.readyState = FakeEventSource.OPEN;
    wb2.emit("open");
    assert.equal(ctx.state.workbenchLinked, true);
    assert.equal(ctx.state.session.banner, null);
  });
});
