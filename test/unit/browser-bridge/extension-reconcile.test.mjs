import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { Script } from 'node:vm';
import { reconcileSession } from '../../../browser-extension/reconcile-session.js';

const savedTab = (tabId) => ({
  tabId, targetId: `page-${tabId}`, sessionId: `root-${tabId}`,
  url: 'https://bridge.example/before', title: 'Before wake', shared: tabId !== 1,
});

const liveTarget = (targetId, tabId, attached = true) => ({ id: targetId, tabId, attached });

const liveTab = (id) => ({ id, url: `https://bridge.example/${id}`, title: `Tab ${id}` });

const childOf = (tabId, parentSessionId, targetId) => ({ tabId, targetId, parentSessionId });

test('wake keeps only approved, attached tabs and refreshes their live metadata', () => {
  const stored = { attachedTabs: { 1: savedTab(1), 2: savedTab(2) } };
  const result = reconcileSession(stored, [1, 2, 3].map((id) => liveTarget(`page-${id}`, id)), [
    liveTab(1), liveTab(2), liveTab(3),
  ]);
  assert.deepEqual(result, {
    attachedTabs: Object.fromEntries([1, 2].map((id) => [id, {
      ...savedTab(id), url: liveTab(id).url, title: liveTab(id).title,
    }])),
    sessionToRoute: {
      'root-1': { tabId: 1, targetId: 'page-1' },
      'root-2': { tabId: 2, targetId: 'page-2' },
    },
    detachedTabs: [],
  });
  assert.deepEqual(stored.attachedTabs[1], savedTab(1));
});

test('wake distinguishes closed tabs from detached, replaced, and mismatched debugger targets', () => {
  const stored = { attachedTabs: Object.fromEntries([1, 2, 3, 4].map((id) => [id, savedTab(id)])) };
  const result = reconcileSession(stored, [
    liveTarget('page-1', 1), liveTarget('page-2', 2, false), liveTarget('replacement', 3), liveTarget('page-4', 5),
  ], [liveTab(2), liveTab(3), liveTab(4)]);
  assert.deepEqual(result.attachedTabs, {});
  assert.deepEqual(result.sessionToRoute, {});
  assert.deepEqual(result.detachedTabs, ['tab_closed', 'debugger_detached', 'debugger_detached', 'debugger_detached']
    .map((reason, index) => ({ type: 'tabDetached', targetId: `page-${index + 1}`, sessionId: `root-${index + 1}`, reason })));
});

test('wake keeps live child routes under the same tab and removes descendants of a vanished parent', () => {
  const stored = {
    attachedTabs: { 1: savedTab(1), 2: savedTab(2), 3: savedTab(3) },
    sessionToRoute: {
      grandchild: childOf(1, 'child', 'active-worker'),
      child: childOf(1, 'root-1', 'active-frame'),
      orphan: childOf(1, 'inactiveFrame', 'orphan-worker'),
      inactiveFrame: childOf(1, 'root-1', 'inactive-frame'),
      closedTabWorker: childOf(3, 'root-3', 'closed-tab-worker'),
      wrongTab: childOf(2, 'root-1', 'wrong-tab-frame'),
      unknownParent: childOf(1, 'untracked', 'unknown-parent-worker'),
    },
  };
  const result = reconcileSession(stored, [
    liveTarget('page-1', 1), liveTarget('page-2', 2), liveTarget('page-3', 3),
    liveTarget('inactive-frame', undefined, false),
    ...['active-frame', 'active-worker', 'orphan-worker', 'closed-tab-worker', 'wrong-tab-frame', 'unknown-parent-worker']
      .map((id) => liveTarget(id)),
  ], [liveTab(1), liveTab(2)]);
  assert.deepEqual(result.sessionToRoute, {
    'root-1': { tabId: 1, targetId: 'page-1' },
    'root-2': { tabId: 2, targetId: 'page-2' },
    child: stored.sessionToRoute.child,
    grandchild: stored.sessionToRoute.grandchild,
  });
  assert.deepEqual(result.detachedTabs, [{
    type: 'tabDetached', targetId: 'page-3', sessionId: 'root-3', reason: 'tab_closed',
  }]);
});

test('zero-build extension has a module worker, a popup and no required host access', () => {
  const extension = new URL('../../../browser-extension/', import.meta.url);
  const load = (file) => readFileSync(new URL(file, extension), 'utf8');
  const manifest = JSON.parse(load('manifest.json'));
  assert.equal(manifest.manifest_version, 3);
  assert.equal(manifest.minimum_chrome_version, '125');
  assert.deepEqual(manifest.background, { service_worker: 'background.js', type: 'module' });
  assert.deepEqual(manifest.action, { default_popup: 'popup.html' });
  assert.deepEqual(new Set(manifest.permissions), new Set(['debugger', 'tabs', 'tabGroups', 'storage', 'scripting', 'activeTab']));
  assert.deepEqual(manifest.optional_host_permissions, ['http://*/*', 'https://*/*']);
  assert.equal(manifest.host_permissions, undefined);
  assert.equal(manifest.content_scripts, undefined);
  assert.match(load('popup.html'), /<script\b[^>]*src="popup\.js"/);
  assert.match(load('background.js'), /from ['"]\.\/reconcile-session\.js['"]/);
  for (const filename of ['popup.js', 'bridge-content.js']) new Script(load(filename), { filename });
});
