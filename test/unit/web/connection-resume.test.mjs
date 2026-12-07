import assert from "node:assert/strict";
import { test } from "node:test";
import { initialState } from "../../../web/workbench/store/initial-state.ts";
import { handleConnectionResume } from "../../../web/workbench/store/lifecycle/handle-connection-resume.ts";
import { openEventSource } from "../../../web/workbench/store/session-stream/open-event-source.ts";
import { closeEventSource } from "../../../web/workbench/store/session-stream/close-event-source.ts";
import { closeWorkbenchEventSource } from "../../../web/workbench/store/workbench-snapshot/close-workbench-event-source.ts";
import { closeObservedEventSource } from "../../../web/workbench/store/observation/close-observed-event-source.ts";
import { openWorkbenchEventSource } from "../../../web/workbench/store/workbench-snapshot/open-workbench-event-source.ts";

class FakeEventSource extends EventTarget {
  static CONNECTING = 0;
  static OPEN = 1;
  static CLOSED = 2;
  static instances = [];

  constructor(url) {
    super();
    this.url = url;
    this.readyState = FakeEventSource.CONNECTING;
    this.closed = false;
    this.onopen = null;
    this.onerror = null;
    this.onmessage = null;
    FakeEventSource.instances.push(this);
  }

  emit(type, init) {
    const event = init ? new MessageEvent(type, init) : new Event(type);
    this.dispatchEvent(event);
    this[`on${type}`]?.(event);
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
  const doc = Object.assign(new EventTarget(), { visibilityState: "visible" });
  Object.defineProperty(globalThis, "EventSource", { value: FakeEventSource, writable: true, configurable: true });
  globalThis.document = doc;
  try {
    return await run(doc);
  } finally {
    for (const source of FakeEventSource.instances) closeObservedEventSource(source);
    if (previousEs === undefined) delete globalThis.EventSource;
    else globalThis.EventSource = previousEs;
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

test("even 1 ms of backgrounding replaces apparently OPEN streams, with a banner only after grace", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  await withFakeEnv(async (doc) => {
    const ctx = createContext("s-1");
    openWorkbenchEventSource(ctx);
    openEventSource(ctx, "s-1", 1);
    const [wb1, sess1] = FakeEventSource.instances;
    wb1.readyState = FakeEventSource.OPEN;
    sess1.readyState = FakeEventSource.OPEN;
    ctx.state = { ...ctx.state, workbenchLinked: true, session: { ...ctx.state.session, connection: "connected" } };

    // No elapsed time: a synchronous visibility flip leaves OPEN streams untouched.
    doc.visibilityState = "hidden";
    handleConnectionResume(ctx, { now: 10_000 });
    doc.visibilityState = "visible";
    handleConnectionResume(ctx, { now: 10_000, graceMs: 30 });
    assert.equal(FakeEventSource.instances.length, 2);

    // Both connections can report OPEN after a real background interval, yet be unusable.
    doc.visibilityState = "hidden";
    handleConnectionResume(ctx, { now: 20_000 });
    doc.visibilityState = "visible";
    handleConnectionResume(ctx, { now: 20_001, graceMs: 30 });
    assert.equal(wb1.closed, true);
    assert.equal(sess1.closed, true);
    assert.equal(FakeEventSource.instances.length, 4);
    assert.equal(ctx.state.session.banner, null);

    t.mock.timers.tick(29);
    assert.equal(ctx.state.session.banner, null);
    t.mock.timers.tick(1);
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

test("a visible silent SSE is replaced independently without a banner; frames and hiding defer expiry", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  await withFakeEnv((doc) => {
    const ctx = createContext("s-1");
    openWorkbenchEventSource(ctx);
    openEventSource(ctx, "s-1", 1);
    const [workbench, session] = FakeEventSource.instances;
    t.mock.timers.tick(34_000);
    workbench.readyState = session.readyState = FakeEventSource.OPEN;
    workbench.emit("open");
    session.emit("open");
    t.mock.timers.tick(34_000);
    assert.equal(FakeEventSource.instances.length, 2, "open counts on both streams");
    workbench.emit("keepalive", { data: "{}" });
    session.emit("host", { data: "{}" });
    t.mock.timers.tick(34_000);
    assert.equal(FakeEventSource.instances.length, 2, "heartbeats and host frames both count");
    session.emit("snapshot", { data: "{}" });
    t.mock.timers.tick(1_000);
    assert.equal(workbench.closed, true);
    assert.equal(ctx.source, session);
    assert.equal(ctx.state.workbenchLinkLosses, 1, "silent loss ends waits on the retired workbench link");
    assert.equal(ctx.state.workbenchLinked, false);
    assert.equal(ctx.state.session.banner, null);

    const replacement = ctx.workbenchSource;
    doc.visibilityState = "hidden";
    doc.dispatchEvent(new Event("visibilitychange"));
    t.mock.timers.tick(70_000);
    assert.equal(ctx.source, session);
    assert.equal(ctx.workbenchSource, replacement);
    doc.visibilityState = "visible";
    doc.dispatchEvent(new Event("visibilitychange"));
    t.mock.timers.tick(34_999);
    assert.equal(ctx.source, session, "a visible interval starts afresh");
    replacement.readyState = FakeEventSource.OPEN;
    replacement.emit("open");
    replacement.emit("collection", { data: "{}" });
    t.mock.timers.tick(1);
    assert.equal(session.closed, true);
    assert.notEqual(ctx.source, session);
    assert.equal(ctx.workbenchSource, replacement);
    assert.equal(ctx.state.session.banner, null);

    closeEventSource(ctx);
    closeWorkbenchEventSource(ctx);
    t.mock.timers.tick(70_000);
    assert.equal(FakeEventSource.instances.length, 4, "closed observations cannot reopen");
  });
});
