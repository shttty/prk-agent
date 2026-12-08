import assert from "node:assert/strict";
import test from "node:test";
import { resolveSessionReloadNotice } from "../../../web/sessions/details/resolve-session-reload-notice.ts";

const row = (overrides = {}) => ({ sessionId: "s1", state: "idle", requiresReload: false, ...overrides });

test("hides reload notice when missing, closed, or no reload is required", () => {
  assert.deepEqual(
    resolveSessionReloadNotice({ sessionRow: undefined, snapshotRequiresReload: true, snapshotState: "idle", connection: "connected", nativePending: false }),
    { visible: false, canReload: false, background: false },
  );
  assert.deepEqual(
    resolveSessionReloadNotice({ sessionRow: row({ state: "closed", requiresReload: true }), snapshotRequiresReload: true, snapshotState: "closed", connection: "connected", nativePending: false }),
    { visible: false, canReload: false, background: false },
  );
  assert.deepEqual(
    resolveSessionReloadNotice({ sessionRow: row({ requiresReload: false }), snapshotRequiresReload: false, snapshotState: "idle", connection: "connected", nativePending: false }),
    { visible: false, canReload: false, background: false },
  );
});

test("shows reload notice from row or snapshot flag and gates reload on connected idle state", () => {
  assert.deepEqual(
    resolveSessionReloadNotice({ sessionRow: row({ requiresReload: true }), snapshotRequiresReload: false, snapshotState: "idle", connection: "connected", nativePending: false }),
    { visible: true, canReload: true, background: false },
  );
  assert.deepEqual(
    resolveSessionReloadNotice({ sessionRow: row({ requiresReload: false }), snapshotRequiresReload: true, snapshotState: undefined, connection: "connected", nativePending: false }),
    { visible: true, canReload: true, background: false },
  );
  assert.deepEqual(
    resolveSessionReloadNotice({ sessionRow: row({ requiresReload: true }), snapshotRequiresReload: true, snapshotState: "running", connection: "connected", nativePending: false }),
    { visible: true, canReload: false, background: false },
  );
  assert.deepEqual(
    resolveSessionReloadNotice({ sessionRow: row({ requiresReload: true }), snapshotRequiresReload: true, snapshotState: "background", connection: "connected", nativePending: false }),
    { visible: true, canReload: false, background: true },
  );
  assert.deepEqual(
    resolveSessionReloadNotice({ sessionRow: row({ requiresReload: true }), snapshotRequiresReload: true, snapshotState: "idle", connection: "disconnected", nativePending: false }),
    { visible: true, canReload: false, background: false },
  );
  assert.deepEqual(
    resolveSessionReloadNotice({ sessionRow: row({ requiresReload: true }), snapshotRequiresReload: true, snapshotState: "idle", connection: "connected", nativePending: true }),
    { visible: true, canReload: false, background: false },
  );
});
