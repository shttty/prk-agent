import { reconcileSession } from './reconcile-session.js';

const portName = 'prk-browser-bridge';
const scriptId = 'prk-bridge-content';
const peers = new Set();
const popupActions = new Set(['status', 'bind', 'unbind', 'share', 'detach', 'settings']);
let preferences = { boundOrigin: null, deviceName: 'Chrome', debugConsole: false };
let session = { attachedTabs: {}, sessionToRoute: {}, prkGroupId: null };
let leader;
let connection;
const ready = restore();
let mutations = Promise.resolve();

chrome.runtime.onConnect.addListener(connectPeer);
chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (sender.url !== chrome.runtime.getURL('popup.html') || !popupActions.has(message?.type)) return;
  mutate(() => popupRequest(message)).then(reply, (error) => reply({ error: error.message }));
  return true;
});
chrome.debugger.onEvent.addListener((source, method, params) => {
  const owner = connection;
  void mutate(() => onDebuggerEvent(owner, source, method, params));
});
chrome.debugger.onDetach.addListener(({ tabId }, reason) => mutate(() => forgetTab(tabId, reason)));
chrome.tabs.onRemoved.addListener((tabId) => mutate(() => forgetTab(tabId, 'tab_closed')));
chrome.tabs.onUpdated.addListener((tabId, changes) => mutate(() => updateTab(tabId, changes)));
chrome.tabGroups.onRemoved.addListener(({ id }) => mutate(async () => {
  if (id !== session.prkGroupId) return;
  session.prkGroupId = null;
  await persistSession();
}));

async function restore() {
  const [configured, stored, targets] = await Promise.all([
    chrome.storage.local.get(preferences), chrome.storage.session.get(Object.keys(session)), chrome.debugger.getTargets(),
  ]);
  const tabs = await Promise.all(Object.keys(stored.attachedTabs ?? {}).map((id) =>
    chrome.tabs.get(Number(id)).catch(() => undefined)));
  const prkGroup = stored.prkGroupId == null ? undefined :
    await chrome.tabGroups.get(stored.prkGroupId).catch(() => undefined);
  const { detachedTabs, ...survivors } = reconcileSession(stored, targets, tabs.filter(Boolean));
  preferences = configured;
  session = { ...survivors, prkGroupId: prkGroup?.id ?? null };
  await persistSession();
  for (const event of detachedTabs) log(`Pruned ${event.targetId}: ${event.reason}`);
}

function mutate(action) {
  const result = mutations.then(() => ready).then(action);
  mutations = result.catch((error) => log(error.message, true));
  return result;
}

function connectPeer(port) {
  if (port.name !== portName || port.sender?.frameId !== 0 || !port.sender.tab || !port.sender.url) return;
  const peer = { port, tabId: port.sender.tab.id, origin: new URL(port.sender.url).origin, open: true };
  port.onDisconnect.addListener(() => forgetPeer(peer));
  port.onMessage.addListener((message) => {
    if (peer !== leader) return;
    if (message.type === 'opened') {
      connection = { peer, socketId: message.socketId, cdpUrl: null };
      send(connection, {
        type: 'hello', name: preferences.deviceName, userAgent: navigator.userAgent,
        debugConsole: preferences.debugConsole, tabs: Object.values(session.attachedTabs),
      });
    } else if (message.socketId !== connection?.socketId) {
      return;
    } else if (message.type === 'closed') {
      clearConnection();
    } else if (message.type === 'frame' && connection) {
      void relayFrame(connection, message.frame);
    }
  });
  void mutate(() => {
    if (!peer.open) return;
    if (peer.origin !== preferences.boundOrigin) return port.disconnect();
    peers.add(peer);
    electPeer();
  }).catch((error) => {
    log(error.message, true);
    port.disconnect();
  });
}

function forgetPeer(peer) {
  peer.open = false;
  peers.delete(peer);
  if (peer !== leader) return;
  leader = undefined;
  clearConnection();
  electPeer();
  refreshPopup();
}

function electPeer() {
  if (leader) return;
  for (const peer of peers) {
    if (peer.origin !== preferences.boundOrigin) continue;
    try {
      peer.port.postMessage({ type: 'lead', name: preferences.deviceName });
      leader = peer;
      refreshPopup();
      return;
    } catch (error) {
      log(error.message, true);
      forgetPeer(peer);
    }
  }
}

function clearConnection() {
  if (!connection) return;
  connection = undefined;
  log('Relay disconnected');
  refreshPopup();
}

function send(owner, frame) {
  if (!owner || owner !== connection) return;
  try {
    owner.peer.port.postMessage({ type: 'send', socketId: owner.socketId, frame });
  } catch (error) {
    log(error.message, true);
    forgetPeer(owner.peer);
  }
}

async function relayFrame(owner, frame) {
  // Pass the relay heartbeat through the port so an online bridge stays live without attached tabs.
  if (frame?.type === 'ping') {
    send(owner, { type: 'pong' });
    return;
  }
  if (frame?.type === 'welcome') {
    if (typeof frame.cdpUrl !== 'string') return;
    owner.cdpUrl = frame.cdpUrl;
    log('Relay connected');
    refreshPopup();
    return;
  }
  if (!Number.isSafeInteger(frame?.id)) return;
  const { id } = frame;
  try {
    let result;
    if (frame.type === 'cdpCommand') {
      const route = await mutate(() => Object.hasOwn(session.sessionToRoute, frame.sessionId) &&
        session.sessionToRoute[frame.sessionId]);
      if (owner !== connection) return;
      if (!route || typeof frame.method !== 'string') throw new Error('Unknown debugger session or command');
      const debuggee = { tabId: route.tabId };
      if (route.parentSessionId) debuggee.sessionId = frame.sessionId;
      result = await chrome.debugger.sendCommand(debuggee, frame.method, frame.params);
    } else {
      result = await mutate(() => owner === connection && runTabCommand(owner, frame));
    }
    send(owner, { type: 'cdpResponse', id, result: result ?? {} });
  } catch (error) {
    send(owner, { type: 'cdpResponse', id, error: { message: error.message } });
  }
}

async function runTabCommand(owner, { type, targetId, url }) {
  if (type === 'createTab') return createAgentTab(owner.peer.tabId, url);
  if (type !== 'closeTab' && type !== 'activateTab') throw new Error('Unknown bridge command');
  const tab = Object.values(session.attachedTabs).find((tab) => tab.targetId === targetId);
  if (!tab) throw new Error('Target is not attached');
  if (type === 'closeTab') {
    await chrome.tabs.remove(tab.tabId);
    await forgetTab(tab.tabId, 'tab_closed');
  } else {
    const activated = await chrome.tabs.update(tab.tabId, { active: true });
    await chrome.windows.update(activated.windowId, { focused: true });
  }
  return {};
}

async function createAgentTab(leaderTabId, url = 'about:blank') {
  const group = session.prkGroupId == null ? undefined :
    await chrome.tabGroups.get(session.prkGroupId).catch(() => undefined);
  const windowId = group?.windowId ?? (await chrome.tabs.get(leaderTabId)).windowId;
  const tab = await chrome.tabs.create({ windowId, url, active: false });
  try {
    if (group) {
      await chrome.tabs.group({ groupId: group.id, tabIds: tab.id });
    } else {
      const groupId = await chrome.tabs.group({ tabIds: tab.id });
      await chrome.tabGroups.update(groupId, { title: 'PRK', color: 'blue' });
      session.prkGroupId = groupId;
    }
    return { targetId: (await attachTab(tab.id, false)).targetId };
  } catch (error) {
    await chrome.tabs.remove(tab.id).catch((cleanup) => log(cleanup.message, true));
    throw error;
  }
}

async function attachTab(tabId, shared) {
  if (Object.hasOwn(session.attachedTabs, tabId)) return session.attachedTabs[tabId];
  const debuggee = { tabId };
  await chrome.debugger.attach(debuggee, '1.3');
  let tab;
  try {
    const [{ targetInfo }, liveTab] = await Promise.all([
      chrome.debugger.sendCommand(debuggee, 'Target.getTargetInfo'), chrome.tabs.get(tabId),
    ]);
    tab = {
      targetId: targetInfo.targetId, tabId, sessionId: crypto.randomUUID(), shared,
      url: liveTab.url ?? targetInfo.url, title: liveTab.title ?? targetInfo.title,
    };
    session.attachedTabs[tabId] = tab;
    session.sessionToRoute[tab.sessionId] = { tabId, targetId: tab.targetId };
    await persistSession();
  } catch (error) {
    delete session.attachedTabs[tabId];
    if (tab) delete session.sessionToRoute[tab.sessionId];
    await chrome.debugger.detach(debuggee).catch((cleanup) => log(cleanup.message, true));
    throw error;
  }
  log(`Attached tab ${tabId}`);
  send(connection, { type: 'tabAttached', tab });
  refreshPopup();
  return tab;
}

async function forgetTab(tabId, reason) {
  const tab = session.attachedTabs[tabId];
  if (!tab) return;
  delete session.attachedTabs[tabId];
  for (const [id, route] of Object.entries(session.sessionToRoute)) {
    if (route.tabId === tabId) delete session.sessionToRoute[id];
  }
  await persistSession();
  log(`Detached tab ${tabId}: ${reason}`);
  send(connection, { type: 'tabDetached', targetId: tab.targetId, sessionId: tab.sessionId, reason });
  refreshPopup();
}

async function updateTab(tabId, { url, title }) {
  const tab = session.attachedTabs[tabId];
  if (!tab || (url === undefined && title === undefined)) return;
  const next = { ...tab, url: url ?? tab.url, title: title ?? tab.title };
  if (next.url === tab.url && next.title === tab.title) return;
  session.attachedTabs[tabId] = next;
  await persistSession();
  send(connection, { type: 'tabUpdated', tab: next });
  refreshPopup();
}

async function onDebuggerEvent(owner, source, method, params) {
  const sessionId = source.sessionId ?? session.attachedTabs[source.tabId]?.sessionId;
  if (!Object.hasOwn(session.sessionToRoute, sessionId)) return;
  if (method === 'Target.attachedToTarget') {
    session.sessionToRoute[params.sessionId] = {
      tabId: source.tabId, targetId: params.targetInfo.targetId, parentSessionId: sessionId,
    };
    await persistSession();
  } else if (method === 'Target.detachedFromTarget') {
    forgetRouteBranch(params.sessionId);
    await persistSession();
  }
  send(owner, { type: 'cdpEvent', sessionId, method, params });
}

function forgetRouteBranch(sessionId) {
  delete session.sessionToRoute[sessionId];
  for (const [childId, route] of Object.entries(session.sessionToRoute)) {
    if (route.parentSessionId === sessionId) forgetRouteBranch(childId);
  }
}

async function popupRequest(message) {
  if (message.type === 'bind') await bindOrigin(message.origin);
  if (message.type === 'unbind') await unbindOrigin();
  if (message.type === 'settings') await updatePreferences(message);
  if (message.type === 'share') {
    if (!preferences.boundOrigin) throw new Error('Bind PRK before sharing a tab');
    await attachTab(message.tabId, true);
  }
  if (message.type === 'detach' && Object.hasOwn(session.attachedTabs, message.tabId)) {
    await chrome.debugger.detach({ tabId: message.tabId });
    await forgetTab(message.tabId, 'user_detached');
  }
  return {
    ...preferences, connectionStatus: connection?.cdpUrl ? 'connected' : leader ? 'connecting' : 'disconnected',
    cdpUrl: connection?.cdpUrl ?? null, tabs: Object.values(session.attachedTabs),
  };
}

async function bindOrigin(origin) {
  const site = new URL(origin);
  if (site.origin !== origin || !['http:', 'https:'].includes(site.protocol)) throw new Error('Not an HTTP(S) origin');
  if (preferences.boundOrigin && preferences.boundOrigin !== origin) throw new Error('Unbind the current PRK site first');
  const matches = [originPermission(site)];
  if (!await chrome.permissions.contains({ origins: matches })) throw new Error('Site permission was not granted');
  const registered = await chrome.scripting.getRegisteredContentScripts({ ids: [scriptId] });
  const script = { id: scriptId, matches, js: ['bridge-content.js'] };
  if (registered.length) await chrome.scripting.updateContentScripts([script]);
  else await chrome.scripting.registerContentScripts([script]);
  await chrome.storage.local.set({ boundOrigin: origin });
  preferences.boundOrigin = origin;
  const tabs = (await chrome.tabs.query({ url: matches })).filter((tab) => tab.url && new URL(tab.url).origin === origin);
  const injected = await Promise.allSettled(tabs.map(({ id }) => chrome.scripting.executeScript({
    target: { tabId: id }, files: ['bridge-content.js'],
  })));
  if (injected.length && injected.every(({ status }) => status === 'rejected')) {
    throw new Error(`Site bound, but script injection failed: ${injected[0].reason.message}`);
  }
  log(`Bound ${origin}`);
}

async function unbindOrigin() {
  if (!preferences.boundOrigin) return;
  const site = new URL(preferences.boundOrigin);
  await chrome.storage.local.remove('boundOrigin');
  preferences.boundOrigin = null;
  for (const peer of [...peers]) {
    peer.port.disconnect();
    forgetPeer(peer);
  }
  const results = await Promise.allSettled([
    chrome.scripting.unregisterContentScripts({ ids: [scriptId] }),
    chrome.permissions.remove({ origins: [originPermission(site)] }),
  ]);
  const failures = results.filter(({ status }) => status === 'rejected').map(({ reason }) => reason.message);
  for (const { tabId } of Object.values(session.attachedTabs)) {
    try {
      await chrome.debugger.detach({ tabId });
    } catch (error) {
      failures.push(error.message);
    }
    await forgetTab(tabId, 'site_unbound');
  }
  log(`Unbound ${site.origin}`);
  if (failures.length) throw new Error(`Site unbound; cleanup failed: ${failures.join('; ')}`);
}

function originPermission(site) {
  const port = site.port || (site.protocol === 'https:' ? '443' : '80');
  return `${site.protocol}//${site.hostname}:${port}/*`;
}

async function updatePreferences({ deviceName, debugConsole }) {
  const updates = {};
  if (typeof deviceName === 'string') updates.deviceName = deviceName.trim() || 'Chrome';
  if (typeof debugConsole === 'boolean') updates.debugConsole = debugConsole;
  await chrome.storage.local.set(updates);
  Object.assign(preferences, updates);
  if (Object.hasOwn(updates, 'deviceName') && leader) {
    try {
      leader.port.postMessage({ type: 'deviceName', name: preferences.deviceName });
    } catch (error) {
      log(error.message, true);
      forgetPeer(leader);
    }
  }
  send(connection, { type: 'settingsUpdated', name: preferences.deviceName, debugConsole: preferences.debugConsole });
}

function persistSession() {
  return chrome.storage.session.set(session);
}

function refreshPopup() {
  void chrome.runtime.sendMessage({ type: 'statusChanged' }).catch(() => {}); // No listener when closed.
}

function log(message, warning = false) {
  console[warning ? 'warn' : 'info'](`${new Date().toISOString()} [PRK bridge] ${message}`);
}
