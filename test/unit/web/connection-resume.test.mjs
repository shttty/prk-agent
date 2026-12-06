import assert from "node:assert/strict";
import { test } from "node:test";
import { initialState } from "../../../web/workbench/store/initial-state.ts";
import { handleConnectionResume } from "../../../web/workbench/store/lifecycle/handle-connection-resume.ts";
import { openEventSource } from "../../../web/workbench/store/session-stream/open-event-source.ts";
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
    resumeBannerTimer: undefined,
    deferredConnectionBanner: null,
  };
}

async function withFakeEnv(run) {
  const previousEs = globalThis.EventSource;
  const previousDoc = globalThis.document;
  FakeEventSource.instances = [];
  const doc = { visibilityState: "visible" };
  globalThis.EventSource = FakeEventSource;
  globalThis.document = doc;
  try {
    return await run(doc);
  } finally {
    globalThis.EventSource = previousEs;
    if (previousDoc === undefined) delete globalThis.document;
    else globalThis.document = previousDoc;
  }
}

test("short background return skips backoff on CONNECTING streams and suppresses the banner when recovery succeeds", async () => {
  await withFakeEnv(async (doc) => {
    const ctx = createContext("s-1");
    openWorkbenchEventSource(ctx);
    openEventSource(ctx, "s-1", 1);
    const [wb1, sess1] = FakeEventSource.instances;

    // Go to background; streams drop into CONNECTING backoff while hidden without flashing a banner.
    doc.visibilityState = "hidden";
    handleConnectionResume(ctx, { now: 1_000 });
    wb1.emit("error");
    sess1.emit("error");
    assert.equal(ctx.state.session.banner, null);

    // Return after 2s: CONNECTING streams are force-reopened immediately, still without flashing a banner.
    doc.visibilityState = "visible";
    handleConnectionResume(ctx, { now: 3_000, graceMs: 50 });
    assert.equal(wb1.closed, true);
    assert.equal(sess1.closed, true);
    assert.equal(FakeEventSource.instances.length, 4);
    assert.equal(ctx.state.session.banner, null);

    // Both streams settle before grace expires -> timer cancelled, banner never appears.
    const [wb2, sess2] = FakeEventSource.instances.slice(2);
    wb2.readyState = FakeEventSource.OPEN;
    wb2.emit("open");
    sess2.readyState = FakeEventSource.OPEN;
    ctx.state = { ...ctx.state, session: { ...ctx.state.session, connection: "connected" } };
    sess2.emit("open");
    sess2.emit("snapshot", { data: "{}" });
    assert.equal(ctx.resumeBannerTimer, undefined);
    await new Promise((resolve) => setTimeout(resolve, 70));
    assert.equal(ctx.state.session.banner, null);
  });
});

test("long background return (>=10s) replaces zombie OPEN streams and reveals the banner if reconnect stalls past grace", async () => {
  await withFakeEnv(async (doc) => {
    const ctx = createContext("s-1");
    openWorkbenchEventSource(ctx);
    openEventSource(ctx, "s-1", 1);
    const [wb1, sess1] = FakeEventSource.instances;
    wb1.readyState = FakeEventSource.OPEN;
    sess1.readyState = FakeEventSource.OPEN;
    ctx.state = { ...ctx.state, workbenchLinked: true, session: { ...ctx.state.session, connection: "connected" } };

    // Brief 2s hide leaves healthy OPEN streams untouched.
    doc.visibilityState = "hidden";
    handleConnectionResume(ctx, { now: 10_000 });
    doc.visibilityState = "visible";
    handleConnectionResume(ctx, { now: 12_000, graceMs: 30 });
    assert.equal(FakeEventSource.instances.length, 2);

    // Long 15s hide replaces zombie OPEN streams on return; if still unconnected after grace, banner shows.
    doc.visibilityState = "hidden";
    handleConnectionResume(ctx, { now: 20_000 });
    doc.visibilityState = "visible";
    handleConnectionResume(ctx, { now: 35_000, graceMs: 30 });
    assert.equal(wb1.closed, true);
    assert.equal(sess1.closed, true);
    assert.equal(FakeEventSource.instances.length, 4);
    assert.equal(ctx.state.session.banner, null);

    await new Promise((resolve) => setTimeout(resolve, 60));
    assert.equal(ctx.state.session.banner?.connection, "session");
    assert.equal(ctx.state.session.banner?.tone, "warning");
  });
});

test("online recovery forces reopen of stale OPEN streams", async () => {
  await withFakeEnv(async () => {
    const ctx = createContext("s-1");
    openWorkbenchEventSource(ctx);
    openEventSource(ctx, "s-1", 1);
    const [wb1, sess1] = FakeEventSource.instances;
    wb1.readyState = FakeEventSource.OPEN;
    sess1.readyState = FakeEventSource.OPEN;

    handleConnectionResume(ctx, { refreshOpen: true, graceMs: 30 });
    assert.equal(wb1.closed, true);
    assert.equal(sess1.closed, true);
    assert.equal(FakeEventSource.instances.length, 4);
    clearTimeout(ctx.resumeBannerTimer);
  });
});
